#!/bin/bash
# Install deps if needed
pip install -r requirements.txt -q

# Start the server
exec uvicorn app:app --host 0.0.0.0 --port 8000 --reload
