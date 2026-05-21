import os
import tempfile
import subprocess
import shutil
from pathlib import Path
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse
import uvicorn
from markitdown import MarkItDown

try:
    import pytesseract
    from PIL import Image
    TESSERACT_AVAILABLE = True
except ImportError:
    TESSERACT_AVAILABLE = False

try:
    import speech_recognition as sr
    SPEECH_RECOGNITION_AVAILABLE = True
except ImportError:
    SPEECH_RECOGNITION_AVAILABLE = False

IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".gif", ".bmp", ".tiff", ".tif", ".webp"}
AUDIO_EXTENSIONS = {".mp3", ".wav", ".ogg", ".flac", ".m4a", ".aac", ".wma"}
VIDEO_EXTENSIONS = {".mp4", ".avi", ".mov", ".mkv", ".webm", ".flv", ".wmv"}

app = FastAPI(title="File to Markdown Converter")

UPLOADS_DIR = Path(__file__).parent / "uploads"
UPLOADS_DIR.mkdir(exist_ok=True)

md_converter = MarkItDown()


def ocr_image_to_markdown(file_path: Path) -> str:
    img = Image.open(file_path)
    text = pytesseract.image_to_string(img)
    name = file_path.name
    lines = [f"# {name}", "", "## Extracted Text (OCR)", ""]
    if text.strip():
        lines.append(text.strip())
    else:
        lines.append("*No text detected in image.*")
    return "\n".join(lines)


def extract_audio_from_video(video_path: Path, out_path: Path) -> bool:
    result = subprocess.run(
        ["ffmpeg", "-y", "-i", str(video_path), "-vn", "-ar", "16000", "-ac", "1",
         "-f", "wav", str(out_path)],
        capture_output=True, timeout=120
    )
    return result.returncode == 0


def convert_audio_to_wav(audio_path: Path, out_path: Path) -> bool:
    result = subprocess.run(
        ["ffmpeg", "-y", "-i", str(audio_path), "-ar", "16000", "-ac", "1",
         "-f", "wav", str(out_path)],
        capture_output=True, timeout=120
    )
    return result.returncode == 0


def transcribe_audio(wav_path: Path) -> str:
    recognizer = sr.Recognizer()
    with sr.AudioFile(str(wav_path)) as source:
        audio = recognizer.record(source)
    try:
        return recognizer.recognize_google(audio)
    except sr.UnknownValueError:
        return ""
    except sr.RequestError as e:
        raise RuntimeError(f"Speech recognition service error: {e}")


def audio_to_markdown(file_path: Path, label: str = "Audio") -> str:
    name = file_path.name
    lines = [f"# {name}", "", f"## {label} Transcription", ""]
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        wav_path = Path(tmp.name)
    try:
        ok = convert_audio_to_wav(file_path, wav_path)
        if not ok:
            return "\n".join(lines + ["*Could not process audio file.*"])
        transcript = transcribe_audio(wav_path)
        lines.append(transcript.strip() if transcript.strip() else "*No speech detected.*")
    finally:
        wav_path.unlink(missing_ok=True)
    return "\n".join(lines)


def video_to_markdown(file_path: Path) -> str:
    name = file_path.name
    lines = [f"# {name}", "", "## Video Transcription", ""]
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        wav_path = Path(tmp.name)
    try:
        ok = extract_audio_from_video(file_path, wav_path)
        if not ok:
            return "\n".join(lines + ["*Could not extract audio from video.*"])
        transcript = transcribe_audio(wav_path)
        lines.append(transcript.strip() if transcript.strip() else "*No speech detected in video.*")
    finally:
        wav_path.unlink(missing_ok=True)
    return "\n".join(lines)


@app.post("/convert")
async def convert_file(file: UploadFile = File(...)):
    suffix = Path(file.filename).suffix.lower()
    ext = suffix if suffix else ".bin"

    with tempfile.NamedTemporaryFile(suffix=ext, delete=False, dir=UPLOADS_DIR) as tmp:
        tmp_path = Path(tmp.name)
        content = await file.read()
        tmp.write(content)

    try:
        if ext in IMAGE_EXTENSIONS:
            if TESSERACT_AVAILABLE:
                markdown = ocr_image_to_markdown(tmp_path)
            else:
                result = md_converter.convert(str(tmp_path))
                markdown = result.text_content
        elif ext in AUDIO_EXTENSIONS:
            if SPEECH_RECOGNITION_AVAILABLE:
                markdown = audio_to_markdown(tmp_path, "Audio")
            else:
                result = md_converter.convert(str(tmp_path))
                markdown = result.text_content
        elif ext in VIDEO_EXTENSIONS:
            if SPEECH_RECOGNITION_AVAILABLE:
                markdown = video_to_markdown(tmp_path)
            else:
                markdown = f"# {file.filename}\n\n*Video transcription requires speech_recognition library.*"
        else:
            result = md_converter.convert(str(tmp_path))
            markdown = result.text_content
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        tmp_path.unlink(missing_ok=True)

    return JSONResponse({"markdown": markdown, "filename": file.filename})


@app.get("/health")
def health():
    return {
        "status": "ok",
        "tesseract": TESSERACT_AVAILABLE,
        "speech_recognition": SPEECH_RECOGNITION_AVAILABLE,
    }


app.mount("/", StaticFiles(directory=str(Path(__file__).parent / "static"), html=True))

if __name__ == "__main__":
    uvicorn.run("app:app", host="0.0.0.0", port=8000, reload=True)
