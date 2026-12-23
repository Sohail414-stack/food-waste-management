import joblib

MODEL_PATH = "mlservice/food_shelf_life_model.pkl"

model = joblib.load(MODEL_PATH)


def predict_shelf_life(food_name, food_description="", category_name=""):
    text = (
        food_name
        + " "
        + food_description
        + " "
        + category_name
    )

    prediction = model.predict([text])[0]

    return round(prediction, 2)


if __name__ == "__main__":

    food_name = input("Enter food name: ")
    food_description = input("Enter food description: ")
    category_name = input("Enter category: ")

    days = predict_shelf_life(
        food_name,
        food_description,
        category_name
    )

    print("\nPredicted Shelf Life:", days, "days")