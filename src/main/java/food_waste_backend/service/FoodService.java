package food_waste_backend.service;

import food_waste_backend.Repository.foodRepository;
import food_waste_backend.Repository.foodRequestRepository;
import food_waste_backend.dto.ProviderDashboardDTO;
import food_waste_backend.entity.food;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class FoodService {

    private final foodRepository foodRepository;
    private final foodRequestRepository foodRequestRepository;
    private final MLService mlService;
    private final FoodRequestService foodRequestService;

    public FoodService(
            foodRepository foodRepository,
            foodRequestRepository foodRequestRepository,
            MLService mlService,
            FoodRequestService foodRequestService
    ) {
        this.foodRepository = foodRepository;
        this.foodRequestRepository = foodRequestRepository;
        this.mlService = mlService;
        this.foodRequestService = foodRequestService;
    }

    // Add food with ML-based expiry calculation
    public food addFood(food food) {

        if (food.getQuantity() == null
                || food.getQuantity() <= 0) {
            throw new IllegalArgumentException(
                    "Food quantity must be greater than 0"
            );
        }

        food.setUploadDate(LocalDateTime.now());

        Double shelfLifeDays = mlService.predictShelfLife(
                food.getFoodName(),
                food.getDescription(),
                food.getCategoryName()
        );

        LocalDateTime baseDate = food.getPreparationDate();

        if (baseDate == null) {
            baseDate = food.getUploadDate();
        }

        LocalDateTime expiryDate = baseDate.plusSeconds(
                (long) (shelfLifeDays * 24 * 60 * 60)
        );

        food.setExpiryDate(expiryDate);
        food.setStatus("AVAILABLE");

        return foodRepository.save(food);
    }

    // Get all food items uploaded by a provider
    public List<food> getFoodByProvider(Long providerId) {
        return foodRepository.findByProviderId(providerId);
    }

    // Get available, unexpired food with positive quantity
    public List<food> getAvailableFood() {
        return foodRepository
                .findByStatusAndQuantityGreaterThanAndExpiryDateAfter(
                        "AVAILABLE",
                        0,
                        LocalDateTime.now()
                );
    }

    // Get food by ID
    public food getFoodById(Long id) {
        return foodRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Food not found"));
    }

    // Update food details
    public food updateFood(Long id, food updatedFood) {

        food existingFood = getFoodById(id);

        if ("REMOVED".equals(existingFood.getStatus())) {
            throw new IllegalStateException(
                    "Removed food cannot be updated"
            );
        }

        if (updatedFood.getQuantity() == null
                || updatedFood.getQuantity() <= 0) {
            throw new IllegalArgumentException(
                    "Food quantity must be greater than 0"
            );
        }

        existingFood.setFoodName(updatedFood.getFoodName());
        existingFood.setFoodType(updatedFood.getFoodType());
        existingFood.setCategoryName(updatedFood.getCategoryName());
        existingFood.setQuantity(updatedFood.getQuantity());
        existingFood.setUnit(updatedFood.getUnit());
        existingFood.setDescription(updatedFood.getDescription());

        existingFood.setPreparationDate(
                updatedFood.getPreparationDate()
        );

        existingFood.setStorageTemperature(
                updatedFood.getStorageTemperature()
        );

        existingFood.setStorageCondition(
                updatedFood.getStorageCondition()
        );

        // Update pickup location
        existingFood.setPickupAddress(
                updatedFood.getPickupAddress()
        );

        existingFood.setLatitude(
                updatedFood.getLatitude()
        );

        existingFood.setLongitude(
                updatedFood.getLongitude()
        );

        // Preserve providerId, uploadDate, expiryDate and status
        return foodRepository.save(existingFood);
    }

    // Provider removes own food
    @Transactional
    public void deleteFood(Long foodId, Long providerId) {

        food existingFood = getFoodById(foodId);

        // Check food ownership
        if (!existingFood.getProviderId().equals(providerId)) {
            throw new SecurityException(
                    "You are not allowed to remove this food"
            );
        }

        // Check already removed
        if ("REMOVED".equals(existingFood.getStatus())) {
            throw new IllegalStateException(
                    "Food is already removed"
            );
        }

        // Prevent removal of reserved food
        if ("RESERVED".equals(existingFood.getStatus())) {
            throw new IllegalStateException(
                    "Reserved food cannot be removed"
            );
        }

        // Check pending or accepted requests
        boolean hasActiveRequests =
                foodRequestRepository.existsByFoodIdAndStatusIn(
                        foodId,
                        List.of("PENDING", "ACCEPTED")
                );

        if (hasActiveRequests) {
            throw new IllegalStateException(
                    "Food cannot be removed because it has pending or accepted requests"
            );
        }

        // Soft delete: preserve food and request history
        existingFood.setStatus("REMOVED");

        foodRepository.save(existingFood);
    }

    // Provider dashboard summary
    public ProviderDashboardDTO getProviderDashboard(Long providerId) {

        List<food> foods =
                foodRepository.findByProviderId(providerId);

        long totalFoodItems = foods.size();
        long availableFoodItems = 0;
        long reservedFoodItems = 0;
        long totalAvailableQuantity = 0;

        LocalDateTime now = LocalDateTime.now();

        for (food item : foods) {

            if ("AVAILABLE".equals(item.getStatus())
                    && item.getQuantity() > 0
                    && item.getExpiryDate() != null
                    && item.getExpiryDate().isAfter(now)) {

                availableFoodItems++;
                totalAvailableQuantity += item.getQuantity();
            }

            if ("RESERVED".equals(item.getStatus())) {
                reservedFoodItems++;
            }
        }

        long[] requestCounts =
                foodRequestService.getProviderRequestCounts(providerId);

        long pendingRequests = requestCounts[0];
        long acceptedRequests = requestCounts[1];
        long rejectedRequests = requestCounts[2];

        return new ProviderDashboardDTO(
                providerId,
                totalFoodItems,
                availableFoodItems,
                reservedFoodItems,
                totalAvailableQuantity,
                pendingRequests,
                acceptedRequests,
                rejectedRequests
        );
    }
}