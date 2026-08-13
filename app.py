"""
Lira's Assistant — backend server.

Holds the Groq API key server-side (loaded from .env) so it is NEVER
exposed to the browser. The frontend calls /api/chat, and this server
forwards the request to Groq on the visitor's behalf.

Run it with:  python app.py
Then open:    http://127.0.0.1:8080
"""

import os

import requests
from dotenv import load_dotenv
from flask import Flask, jsonify, request, send_from_directory

# --- Configuration -----------------------------------------------------------

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# On Windows, load_dotenv() needs an absolute path (the working directory may
# not be the project directory when Flask runs in the background).
load_dotenv(os.path.join(BASE_DIR, ".env"))

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
MODEL = "llama-3.3-70b-versatile"

# Disable Flask's automatic static folder so files like .env and app.py are
# never served to the browser. The three frontend files are served explicitly.
app = Flask(__name__, static_folder=None)


# --- CORS --------------------------------------------------------------------
# Lets the page work both when served here AND when opened directly from disk
# (file://), since a file:// page calls this server cross-origin.


@app.after_request
def add_cors_headers(response):
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    response.headers["Access-Control-Allow-Methods"] = "POST, OPTIONS"
    return response


# --- Frontend files (served explicitly, nothing else is exposed) -------------


@app.route("/")
def index():
    return send_from_directory(BASE_DIR, "index.html")


@app.route("/style.css")
def style_css():
    return send_from_directory(BASE_DIR, "style.css")


@app.route("/script.js")
def script_js():
    return send_from_directory(BASE_DIR, "script.js")


# --- API ---------------------------------------------------------------------


@app.route("/api/chat", methods=["POST", "OPTIONS"])
def chat():
    if request.method == "OPTIONS":
        return ("", 204)

    data = request.get_json(silent=True) or {}
    message = (data.get("message") or "").strip()

    if not message:
        return jsonify({"error": "No message provided."}), 400

    if not GROQ_API_KEY:
        return jsonify({"error": "Server is missing the API key."}), 500

    try:
        response = requests.post(
            GROQ_URL,
            headers={
                "Authorization": "Bearer " + GROQ_API_KEY,
                "Content-Type": "application/json",
            },
            json={
                "model": MODEL,
                "messages": [{"role": "user", "content": message}],
            },
            timeout=60,
        )
    except requests.RequestException:
        return jsonify({"error": "Could not reach Groq."}), 502

    if response.status_code != 200:
        return (
            jsonify({"error": "Groq returned HTTP " + str(response.status_code)}),
            response.status_code,
        )

    try:
        payload = response.json()
        answer = (
            payload.get("choices", [{}])[0]
            .get("message", {})
            .get("content", "")
        ).strip()
    except (ValueError, IndexError, AttributeError, TypeError):
        return jsonify({"error": "Unexpected response from Groq."}), 502

    if not answer:
        return jsonify({"error": "Empty answer received."}), 502

    return jsonify({"answer": answer})


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=8080, debug=False)
