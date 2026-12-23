import pandas as pd
import joblib

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.ensemble import RandomForestRegressor
from sklearn.pipeline import Pipeline
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, r2_score


# Dataset
data_path = "mlservice/dataset/food_shelf_life_v2.csv"

df = pd.read_csv(data_path)


# Remove rows where important values are missing
df = df.dropna(
    subset=[
        "food_name",
        "category_name",
        "shelf_life_days"
    ]
)


# Combine food name, description and category
df["text"] = (
    df["food_name"].fillna("")
    + " "
    + df["food_description"].fillna("")
    + " "
    + df["category_name"].fillna("")
)


# Input and target
X = df["text"]
y = df["shelf_life_days"]


# Train/Test split
X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.20,
    random_state=42
)


# ML Pipeline
model = Pipeline([
    (
        "tfidf",
        TfidfVectorizer(
            lowercase=True,
            ngram_range=(1, 2)
        )
    ),
    (
        "model",
        RandomForestRegressor(
            n_estimators=200,
            random_state=42
        )
    )
])


# Train
print("Training V2 model...")

model.fit(X_train, y_train)


# Prediction
predictions = model.predict(X_test)


# Evaluation
mae = mean_absolute_error(y_test, predictions)
r2 = r2_score(y_test, predictions)


print("\nV2 Model Training Completed")
print("----------------------------")
print("Total records:", len(df))
print("Training records:", len(X_train))
print("Testing records:", len(X_test))
print("MAE:", round(mae, 2))
print("R2 Score:", round(r2, 2))


# Save model
model_path = "mlservice/food_shelf_life_model.pkl"

joblib.dump(model, model_path)

print("\nV2 Model saved successfully:")
print(model_path)