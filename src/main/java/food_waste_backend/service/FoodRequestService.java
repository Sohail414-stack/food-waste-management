
package food_waste_backend.service;

import food_waste_backend.Repository.foodRepository;
import food_waste_backend.Repository.foodRequestRepository;
import food_waste_backend.Repository.userRepository;

import food_waste_backend.dto.ReceiverFoodHistoryDTO;
import food_waste_backend.dto.ReceiverFoodHistorySummaryDTO;

import food_waste_backend.entity.food;
import food_waste_backend.entity.foodRequest;
import food_waste_backend.entity.user;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
public class FoodRequestService {

    private final foodRequestRepository foodRequestRepository;
    private final foodRepository foodRepository;
    private final userRepository userRepository;

    private static final SecureRandom RANDOM = new SecureRandom();

    public FoodRequestService(
            foodRequestRepository foodRequestRepository,
            foodRepository foodRepository,
            userRepository userRepository) {

        this.foodRequestRepository = foodRequestRepository;
        this.foodRepository = foodRepository;
        this.userRepository = userRepository;
    }

    // Receiver creates a request and quantity is reserved.
    @Transactional
    public foodRequest createRequest(foodRequest request) {

        if (request == null || request.getFoodId() == null) {
            throw new IllegalArgumentException("Food ID is required");
        }

        if (request.getReceiverId() == null) {
            throw new IllegalArgumentException("Receiver ID is required");
        }

        if (request.getQuantity() == null || request.getQuantity() <= 0) {
            throw new IllegalArgumentException(
                    "Quantity must be greater than 0");
        }

        food existingFood =
                foodRepository.findByIdForUpdate(request.getFoodId());

        if (existingFood == null) {
            throw new RuntimeException("Food not found");
        }

        if (!"AVAILABLE".equals(existingFood.getStatus())) {
            throw new RuntimeException("Food is not available");
        }

        if (existingFood.getExpiryDate() == null
                || !existingFood.getExpiryDate().isAfter(LocalDateTime.now())) {
            throw new RuntimeException("Food is expired or expiry date is missing");
        }

        if (existingFood.getQuantity() == null
                || existingFood.getQuantity() <= 0) {
            throw new RuntimeException("Food is out of stock");
        }

        if (request.getQuantity() > existingFood.getQuantity()) {
            throw new RuntimeException("Requested quantity is not available");
        }

        int remaining =
                existingFood.getQuantity() - request.getQuantity();

        existingFood.setQuantity(remaining);

        if (remaining == 0) {
            existingFood.setStatus("RESERVED");
        }

        foodRepository.save(existingFood);

        request.setRequestDate(LocalDateTime.now());
        request.setStatus("PENDING");
        request.setPickupCode(null);
        request.setCompletedAt(null);

        return foodRequestRepository.save(request);
    }

    // Provider accepts request.
    @Transactional
    public foodRequest acceptRequest(Long requestId) {

        foodRequest request =
                foodRequestRepository.findByIdForUpdate(requestId);

        if (request == null) {
            throw new RuntimeException("Food request not found");
        }

        if (!"PENDING".equals(request.getStatus())) {
            throw new RuntimeException("Request already processed");
        }

        food existingFood =
                foodRepository.findByIdForUpdate(request.getFoodId());

        if (existingFood == null) {
            throw new RuntimeException("Food not found");
        }

        String pickupCode =
                String.valueOf(100000 + RANDOM.nextInt(900000));

        request.setStatus("ACCEPTED");
        request.setPickupCode(pickupCode);
        request.setCompletedAt(null);

        // Quantity is already reserved. Do not deduct again.
        return foodRequestRepository.save(request);
    }

    // Verify pickup code.
    @Transactional
    public foodRequest verifyPickupCode(
            Long requestId,
            Long providerId,
            String enteredCode) {

        foodRequest request =
                foodRequestRepository.findByIdForUpdate(requestId);

        if (request == null) {
            throw new RuntimeException("Food request not found");
        }

        if (!"ACCEPTED".equals(request.getStatus())) {
            throw new RuntimeException(
                    "Only accepted requests can be completed");
        }

        food existingFood =
                foodRepository.findById(request.getFoodId())
                        .orElseThrow(() ->
                                new RuntimeException("Food not found"));

        if (existingFood.getProviderId() == null
                || !existingFood.getProviderId().equals(providerId)) {
            throw new RuntimeException(
                    "You are not authorized to verify this pickup");
        }

        if (enteredCode == null
                || !enteredCode.matches("\\d{6}")
                || request.getPickupCode() == null
                || !enteredCode.equals(request.getPickupCode())) {
            throw new RuntimeException("Invalid pickup code");
        }

        request.setStatus("COMPLETED");
        request.setCompletedAt(LocalDateTime.now());

        return foodRequestRepository.save(request);
    }

    // Provider rejects pending request.
    @Transactional
    public foodRequest rejectRequest(Long requestId) {

        foodRequest request =
                foodRequestRepository.findByIdForUpdate(requestId);

        if (request == null) {
            throw new RuntimeException("Food request not found");
        }

        if (!"PENDING".equals(request.getStatus())) {
            throw new RuntimeException("Request already processed");
        }

        food existingFood =
                foodRepository.findByIdForUpdate(request.getFoodId());

        if (existingFood == null) {
            throw new RuntimeException("Food not found");
        }

        restoreQuantity(existingFood, request.getQuantity());

        request.setStatus("REJECTED");
        request.setPickupCode(null);

        return foodRequestRepository.save(request);
    }

    // Receiver cancels own pending request.
    @Transactional
    public foodRequest cancelRequest(Long requestId, Long receiverId) {

        foodRequest request =
                foodRequestRepository.findByIdForUpdate(requestId);

        if (request == null) {
            throw new RuntimeException("Food request not found");
        }

        if (request.getReceiverId() == null
                || !request.getReceiverId().equals(receiverId)) {
            throw new RuntimeException(
                    "You can cancel only your own request");
        }

        if (!"PENDING".equals(request.getStatus())) {
            throw new RuntimeException(
                    "Only pending requests can be cancelled");
        }

        food existingFood =
                foodRepository.findByIdForUpdate(request.getFoodId());

        if (existingFood == null) {
            throw new RuntimeException("Food not found");
        }

        restoreQuantity(existingFood, request.getQuantity());

        request.setStatus("CANCELLED");
        request.setPickupCode(null);

        return foodRequestRepository.save(request);
    }

    // Provider cancels accepted request.
    @Transactional
    public foodRequest cancelAcceptedRequest(
            Long requestId,
            Long providerId) {

        foodRequest request =
                foodRequestRepository.findByIdForUpdate(requestId);

        if (request == null) {
            throw new RuntimeException("Food request not found");
        }

        if (!"ACCEPTED".equals(request.getStatus())) {
            throw new RuntimeException(
                    "Only accepted requests can be cancelled by provider");
        }

        food existingFood =
                foodRepository.findByIdForUpdate(request.getFoodId());

        if (existingFood == null) {
            throw new RuntimeException("Food not found");
        }

        if (existingFood.getProviderId() == null
                || !existingFood.getProviderId().equals(providerId)) {
            throw new RuntimeException(
                    "You are not authorized to cancel this request");
        }

        restoreQuantity(existingFood, request.getQuantity());

        request.setPickupCode(null);
        request.setStatus("CANCELLED");

        return foodRequestRepository.save(request);
    }

    // Common quantity restoration method.
    private void restoreQuantity(
            food existingFood,
            Integer requestedQuantity) {

        if (requestedQuantity == null || requestedQuantity <= 0) {
            throw new RuntimeException("Invalid requested quantity");
        }

        int currentQuantity = existingFood.getQuantity() == null
                ? 0
                : existingFood.getQuantity();

        int restoredQuantity = currentQuantity + requestedQuantity;

        existingFood.setQuantity(restoredQuantity);

        if (existingFood.getExpiryDate() != null
                && existingFood.getExpiryDate().isAfter(LocalDateTime.now())) {
            existingFood.setStatus("AVAILABLE");
        } else {
            existingFood.setStatus("EXPIRED");
        }

        foodRepository.save(existingFood);
    }

    public List<foodRequest> getRequestsByReceiver(Long receiverId) {
        return foodRequestRepository.findByReceiverId(receiverId);
    }

    public List<foodRequest> getRequestsByFood(Long foodId) {
        return foodRequestRepository.findByFoodId(foodId);
    }

    public List<foodRequest> getRequestsByStatus(String status) {
        return foodRequestRepository.findByStatus(status);
    }

    public foodRequest getRequestById(Long id) {
        return foodRequestRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Food request not found"));
    }

    // Receiver detailed food history.
    public List<ReceiverFoodHistoryDTO> getReceiverFoodHistory(
            Long receiverId) {

        List<foodRequest> requests =
                foodRequestRepository.findByReceiverId(receiverId);

        List<ReceiverFoodHistoryDTO> history = new ArrayList<>();

        for (foodRequest request : requests) {

            food existingFood =
                    foodRepository.findById(request.getFoodId()).orElse(null);

            if (existingFood == null) {
                continue;
            }

            user provider = existingFood.getProviderId() == null
                    ? null
                    : userRepository.findById(existingFood.getProviderId())
                            .orElse(null);

            String providerName = provider != null
                    ? provider.getName()
                    : "Unknown";

            String providerAddress =
                    provider != null && provider.getAddress() != null
                            ? provider.getAddress()
                            : "Not provided";

            history.add(new ReceiverFoodHistoryDTO(
                    request.getId(),
                    existingFood.getId(),
                    existingFood.getFoodName(),
                    existingFood.getProviderId(),
                    providerName,
                    providerAddress,
                    request.getQuantity(),
                    existingFood.getUnit(),
                    request.getRequestDate(),
                    request.getStatus()
            ));
        }

        return history;
    }

    // Receiver history summary.
    public ReceiverFoodHistorySummaryDTO getReceiverFoodHistorySummary(
            Long receiverId) {

        List<foodRequest> requests =
                foodRequestRepository.findByReceiverId(receiverId);

        long totalRequests = requests.size();
        long acceptedRequests = 0;
        long pendingRequests = 0;
        long cancelledRequests = 0;
        long rejectedRequests = 0;
        long totalAcceptedQuantity = 0;

        for (foodRequest request : requests) {

            String status = request.getStatus();

            if ("ACCEPTED".equals(status)) {
                acceptedRequests++;
                totalAcceptedQuantity += request.getQuantity();

            } else if ("PENDING".equals(status)) {
                pendingRequests++;

            } else if ("CANCELLED".equals(status)) {
                cancelledRequests++;

            } else if ("REJECTED".equals(status)) {
                rejectedRequests++;
            }
        }

        return new ReceiverFoodHistorySummaryDTO(
                receiverId,
                totalRequests,
                acceptedRequests,
                pendingRequests,
                cancelledRequests,
                rejectedRequests,
                totalAcceptedQuantity
        );
    }

    // Provider dashboard counts.
    public long[] getProviderRequestCounts(Long providerId) {

        List<food> foods = foodRepository.findByProviderId(providerId);
        List<Long> foodIds = new ArrayList<>();

        for (food item : foods) {
            foodIds.add(item.getId());
        }

        if (foodIds.isEmpty()) {
            return new long[]{0, 0, 0};
        }

        long pending = foodRequestRepository
                .findByFoodIdInAndStatus(foodIds, "PENDING").size();

        long accepted = foodRequestRepository
                .findByFoodIdInAndStatus(foodIds, "ACCEPTED").size();

        long rejected = foodRequestRepository
                .findByFoodIdInAndStatus(foodIds, "REJECTED").size();

        return new long[]{pending, accepted, rejected};
    }

    // Provider pending requests.
    public List<foodRequest> getPendingRequestsByProvider(Long providerId) {

        List<food> foods = foodRepository.findByProviderId(providerId);
        List<Long> foodIds = new ArrayList<>();

        for (food item : foods) {
            foodIds.add(item.getId());
        }

        if (foodIds.isEmpty()) {
            return new ArrayList<>();
        }

        return foodRequestRepository
                .findByFoodIdInAndStatus(foodIds, "PENDING");
    }

    // Provider accepted requests.
    public List<foodRequest> getAcceptedRequestsByProvider(Long providerId) {

        List<food> foods = foodRepository.findByProviderId(providerId);
        List<foodRequest> acceptedRequests = new ArrayList<>();

        for (food item : foods) {

            List<foodRequest> requests =
                    foodRequestRepository.findByFoodId(item.getId());

            for (foodRequest request : requests) {

                if ("ACCEPTED".equals(request.getStatus())) {
                    acceptedRequests.add(request);
                }
            }
        }

        return acceptedRequests;
    }
}
