package food_waste_backend.controller;

import food_waste_backend.entity.food;
import food_waste_backend.service.FoodService;
import food_waste_backend.dto.ProviderDashboardDTO;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/food")
public class FoodController {

    private final FoodService foodService;

    public FoodController(FoodService foodService) {
        this.foodService = foodService;
    }

    // Add food with quantity validation
    @PostMapping("/add")
    public ResponseEntity<?> addFood(@RequestBody food food) {
        try {
            food savedFood = foodService.addFood(food);
            return ResponseEntity.ok(savedFood);

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // Get food uploaded by a provider
    @GetMapping("/provider/{providerId}")
    public ResponseEntity<List<food>> getFoodByProvider(
            @PathVariable Long providerId) {

        return ResponseEntity.ok(
                foodService.getFoodByProvider(providerId)
        );
    }

    // Get available food
    @GetMapping("/available")
    public ResponseEntity<List<food>> getAvailableFood() {
        return ResponseEntity.ok(
                foodService.getAvailableFood()
        );
    }

    // Provider dashboard
    @GetMapping("/provider/{providerId}/dashboard")
    public ResponseEntity<ProviderDashboardDTO> getProviderDashboard(
            @PathVariable Long providerId) {

        return ResponseEntity.ok(
                foodService.getProviderDashboard(providerId)
        );
    }

    // Get food by ID
    @GetMapping("/{id}")
    public ResponseEntity<?> getFoodById(@PathVariable Long id) {
        try {
            return ResponseEntity.ok(
                    foodService.getFoodById(id)
            );

        } catch (RuntimeException e) {
            return ResponseEntity.status(404).body(e.getMessage());
        }
    }

    // Update food by ID
    @PutMapping("/update/{id}")
    public ResponseEntity<?> updateFood(
            @PathVariable Long id,
            @RequestBody food updatedFood) {

        try {
            return ResponseEntity.ok(
                    foodService.updateFood(id, updatedFood)
            );

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());

        } catch (RuntimeException e) {
            return ResponseEntity.status(404).body(e.getMessage());
        }
    }

    // Provider removes own food
    @DeleteMapping("/delete/{foodId}/{providerId}")
    public ResponseEntity<?> deleteFood(
            @PathVariable Long foodId,
            @PathVariable Long providerId) {

        try {
            foodService.deleteFood(foodId, providerId);

            return ResponseEntity.ok(
                    "Food removed successfully"
            );

        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(e.getMessage());

        } catch (IllegalStateException e) {
            return ResponseEntity.status(409).body(e.getMessage());

        } catch (RuntimeException e) {
            return ResponseEntity.status(404).body(e.getMessage());
        }
    }
}