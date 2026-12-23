import json
import csv


# FoodKeeper JSON file
input_file = "mlservice/dataset/foodkeepe.json"

# Output CSV file
output_file = "mlservice/dataset/food_shelf_life.csv"


# Load JSON
with open(input_file, "r", encoding="utf-8") as file:
    data = json.load(file)


# Get Product sheet
product_sheet = None

for sheet in data["sheets"]:
    if sheet.get("name") == "Product":
        product_sheet = sheet
        break


if product_sheet is None:
    raise Exception("Product sheet not found")


# Convert nested list into dictionaries
rows = []

for row in product_sheet["data"]:

    record = {}

    for item in row:
        record.update(item)

    rows.append(record)


# Convert shelf-life to days
def convert_to_days(value, metric):

    if value is None or metric is None:
        return None

    metric = str(metric).lower()

    if metric == "days":
        return float(value)

    if metric == "weeks":
        return float(value) * 7

    if metric == "months":
        return float(value) * 30

    if metric == "years":
        return float(value) * 365

    return None


# Prepare ML dataset
ml_rows = []


for row in rows:

    min_value = row.get("DOP_Refrigerate_Min")
    max_value = row.get("DOP_Refrigerate_Max")
    metric = row.get("DOP_Refrigerate_Metric")

    min_days = convert_to_days(min_value, metric)
    max_days = convert_to_days(max_value, metric)


    # Only use records with valid shelf-life
    if min_days is None or max_days is None:
        continue


    # Average shelf life
    shelf_life_days = (min_days + max_days) / 2


    ml_rows.append({
        "food_name": row.get("Name"),
        "food_description": row.get("Name_subtitle"),
        "shelf_life_min_days": min_days,
        "shelf_life_max_days": max_days,
        "shelf_life_days": shelf_life_days
    })


# Save CSV
with open(output_file, "w", newline="", encoding="utf-8") as file:

    fieldnames = [
        "food_name",
        "food_description",
        "shelf_life_min_days",
        "shelf_life_max_days",
        "shelf_life_days"
    ]

    writer = csv.DictWriter(file, fieldnames=fieldnames)

    writer.writeheader()
    writer.writerows(ml_rows)


print("Dataset conversion completed.")
print("Total usable records:", len(ml_rows))
print("Output:", output_file)