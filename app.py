from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
import os

app = Flask(__name__)
CORS(app)

# ======================
# BASIC ROUTES
# ======================

@app.route('/')
def index():
    return "Flask app is running 🚀"

@app.route('/test')
def test():
    return jsonify({"status": "working"})

# ======================
# SAFE ANALYZE (NO ML / DB)
# ======================

@app.route('/analyze', methods=['POST'])
def analyze():
    data = request.get_json()

    if not data or "text" not in data:
        return jsonify({"error": "No text provided"}), 400

    text = data["text"]

    # Dummy logic (for deployment test)
    if "fake" in text.lower():
        result = "FAKE"
        confidence = 80
    else:
        result = "REAL"
        confidence = 70

    return jsonify({
        "final_result": {
            "status": result,
            "confidence": confidence
        }
    })

# ======================
# RUN APP
# ======================

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port)