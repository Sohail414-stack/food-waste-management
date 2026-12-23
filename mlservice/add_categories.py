import json
import csv


input_file = "mlservice/dataset/foodkeepe.json"
output_file = "mlservice/dataset/food_shelf_life_v2.csv"


# Load JSON
with open(input_file, "r", encoding="utf-8") as file:
    data = json.load(file)


# Convert sheet rows into dictionaries
def convert_rows(sheet):

    return [
        {key: value for item in row for key, value in item.items()}
        for row in sheet["data"]
    ]


# Find Product and Category sheets
product_sheet = next(
    sheet for sheet in data["sheets"]
    if sheet.get("name") == "Product"
)

category_sheet = next(
    sheet for sheet in data["sheets"]
    if sheet.get("name") == "Category"
)


products = convert_rows(product_sheet)
categories = convert_rows(category_sheet)


# Create Category ID → Category Name mapping
category_map = {
    int(category["ID"]): category["Category_Name"]
    for category in categories
}


output_rows = []


for product in products:

    min_value = product.get("DOP_Refrigerate_Min")
    max_value = product.get("DOP_Refrigerate_Max")
    metric = product.get("DOP_Refrigerate_Metric")

    if min_value is None or max_value is None or metric is None:
        continue


    metric = str(metric).lower()


    # Convert shelf life to days
    multiplier = {
        "days": 1,
        "weeks": 7,
        "months": 30,
        "years": 365
    }.get(metric)


    if multiplier is None:
        continue


    min_days = float(min_value) * multiplier
    max_days = float(max_value) * multiplier

    shelf_life_days = (min_days + max_days) / 2


    category_id = product.get("Category_ID")

    category_name = category_map.get(
        int(category_id) if category_id is not None else -1,
        "Unknown"
    )


    output_rows.append({
        "food_name": product.get("Name"),
        "food_description": product.get("Name_subtitle"),
        "category_name": category_name,
        "shelf_life_min_days": min_days,
        "shelf_life_max_days": max_days,
        "shelf_life_days": shelf_life_days
    })


# Save CSV
fieldnames = [
    "food_name",
    "food_description",
    "category_name",
    "shelf_life_min_days",
    "shelf_life_max_days",
    "shelf_life_days"
]


with open(
    output_file,
    "w",
    newline="",
    encoding="utf-8"
) as file:

    writer = csv.DictWriter(
        file,
        fieldnames=fieldnames
    )

    writer.writeheader()
    writer.writerows(output_rows)


print("Category mapping completed.")
print("Total records:", len(output_rows))
print("Output:", output_file)