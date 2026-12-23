
from flask import Flask, request, jsonify
from pathlib import Path
import joblib
import os

app = Flask(__name__)

# Load model using an absolute path
BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "food_shelf_life_model.pkl"

model = joblib.load(MODEL_PATH)


@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "message": "FoodRescue ML Service is running"
    })


@app.route("/health", methods=["GET"])
def health():
    return jsonify({
        "status": "healthy",
        "model_loaded": model is not None
    })


@app.route("/predict", methods=["POST"])
def predict():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Valid JSON body is required"}), 400

    food_name = str(data.get("foodName") or "").strip()
    description = str(data.get("description") or "").strip()
    category_name = str(data.get("categoryName") or "").strip()

    if not food_name:
        return jsonify({
            "error": "foodName is required"
        }), 400

    text = f"{food_name} {description} {category_name}"

    prediction = model.predict([text])[0]
    prediction = round(float(prediction), 2)

    return jsonify({
        "foodName": food_name,
        "description": description,
        "categoryName": category_name,
        "predictedShelfLifeDays": prediction
    })


if __name__ == "__main__":

    port = int(os.environ.get("PORT", 5000))

    print("FoodRescue ML Service Started")
    print(f"Running on port {port}")

    app.run(
        host="0.0.0.0",
        port=port,
        debug=False
    )
