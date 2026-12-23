package food_waste_backend.controller;

import food_waste_backend.entity.foodRequest;
import food_waste_backend.service.FoodRequestService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/food-request")
public class FoodRequestController {

    private final FoodRequestService foodRequestService;

    public FoodRequestController(FoodRequestService foodRequestService) {
        this.foodRequestService = foodRequestService;
    }

    // Receiver food request karega
    @PostMapping("/create")
    public ResponseEntity<?> createRequest(
            @RequestBody foodRequest request) {

        try {
            foodRequest savedRequest =
                    foodRequestService.createRequest(request);

            return ResponseEntity.ok(savedRequest);

        } catch (RuntimeException e) {

            if ("Food not found".equals(e.getMessage())) {
                return ResponseEntity.status(404).body(e.getMessage());
            }

            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // Provider request accept karega
    // Pickup code provider ko response mein expose nahi hoga
    @PutMapping("/accept/{requestId}")
    public ResponseEntity<?> acceptRequest(
            @PathVariable Long requestId) {

        try {
            foodRequest acceptedRequest =
                    foodRequestService.acceptRequest(requestId);

            return ResponseEntity.ok(
                    Map.of(
                            "message", "Request accepted successfully",
                            "requestId", acceptedRequest.getId(),
                            "status", acceptedRequest.getStatus()
                    )
            );

        } catch (RuntimeException e) {

            if ("Food request not found".equals(e.getMessage())
                    || "Food not found".equals(e.getMessage())) {
                return ResponseEntity.status(404).body(e.getMessage());
            }

            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // Provider request reject karega
    @PutMapping("/reject/{requestId}")
    public ResponseEntity<?> rejectRequest(
            @PathVariable Long requestId) {

        try {
            foodRequest rejectedRequest =
                    foodRequestService.rejectRequest(requestId);

            return ResponseEntity.ok(rejectedRequest);

        } catch (RuntimeException e) {

            if ("Food request not found".equals(e.getMessage())) {
                return ResponseEntity.status(404).body(e.getMessage());
            }

            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // Receiver apni PENDING request cancel karega
    @PutMapping("/cancel/{requestId}/{receiverId}")
    public ResponseEntity<?> cancelRequest(
            @PathVariable Long requestId,
            @PathVariable Long receiverId) {

        try {
            foodRequest cancelledRequest =
                    foodRequestService.cancelRequest(requestId, receiverId);

            return ResponseEntity.ok(cancelledRequest);

        } catch (RuntimeException e) {

            if ("Food request not found".equals(e.getMessage())) {
                return ResponseEntity.status(404).body(e.getMessage());
            }

            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // Provider accepted request cancel karega
    // Reserved quantity restore hogi aur pickup code invalidate hoga
    @PutMapping("/provider-cancel/{requestId}/{providerId}")
    public ResponseEntity<?> cancelAcceptedRequest(
            @PathVariable Long requestId,
            @PathVariable Long providerId) {

        try {
            foodRequest cancelledRequest =
                    foodRequestService.cancelAcceptedRequest(
                            requestId,
                            providerId
                    );

            return ResponseEntity.ok(
                    Map.of(
                            "message", "Accepted request cancelled by provider",
                            "requestId", cancelledRequest.getId(),
                            "status", cancelledRequest.getStatus()
                    )
            );

        } catch (RuntimeException e) {

            if ("Food request not found".equals(e.getMessage())
                    || "Food not found".equals(e.getMessage())) {
                return ResponseEntity.status(404).body(e.getMessage());
            }

            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // Receiver ki saari requests
    @GetMapping("/receiver/{receiverId}")
    public ResponseEntity<List<foodRequest>> getRequestsByReceiver(
            @PathVariable Long receiverId) {

        return ResponseEntity.ok(
                foodRequestService.getRequestsByReceiver(receiverId)
        );
    }

    // Receiver ki detailed food history
    @GetMapping("/receiver/{receiverId}/history")
    public ResponseEntity<?> getReceiverFoodHistory(
            @PathVariable Long receiverId) {

        return ResponseEntity.ok(
                foodRequestService.getReceiverFoodHistory(receiverId)
        );
    }

    // Receiver ki food history summary
    @GetMapping("/receiver/{receiverId}/summary")
    public ResponseEntity<?> getReceiverFoodHistorySummary(
            @PathVariable Long receiverId) {

        return ResponseEntity.ok(
                foodRequestService.getReceiverFoodHistorySummary(receiverId)
        );
    }

    // Kisi food ki requests
    @GetMapping("/food/{foodId}")
    public ResponseEntity<List<foodRequest>> getRequestsByFood(
            @PathVariable Long foodId) {

        return ResponseEntity.ok(
                foodRequestService.getRequestsByFood(foodId)
        );
    }

    // Status ke according requests
    @GetMapping("/status/{status}")
    public ResponseEntity<List<foodRequest>> getRequestsByStatus(
            @PathVariable String status) {

        return ResponseEntity.ok(
                foodRequestService.getRequestsByStatus(status)
        );
    }

    // Provider ki pending requests
    @GetMapping("/provider/{providerId}/pending")
    public ResponseEntity<List<foodRequest>> getPendingRequestsByProvider(
            @PathVariable Long providerId) {

        return ResponseEntity.ok(
                foodRequestService.getPendingRequestsByProvider(providerId)
        );
    }

    // Provider ki accepted requests
    // Pickup code is endpoint se expose nahi hoga
    @GetMapping("/provider/{providerId}/accepted")
    public ResponseEntity<?> getAcceptedRequestsByProvider(
            @PathVariable Long providerId) {

        List<foodRequest> requests =
                foodRequestService.getAcceptedRequestsByProvider(providerId);

        List<Map<String, Object>> response = new ArrayList<>();

        for (foodRequest request : requests) {

            Map<String, Object> item = new LinkedHashMap<>();

            item.put("id", request.getId());
            item.put("foodId", request.getFoodId());
            item.put("receiverId", request.getReceiverId());
            item.put("quantity", request.getQuantity());
            item.put("requestDate", request.getRequestDate());
            item.put("status", request.getStatus());

            response.add(item);
        }

        return ResponseEntity.ok(response);
    }

    // Request ID se request
    @GetMapping("/{id}")
    public ResponseEntity<?> getRequestById(
            @PathVariable Long id) {

        try {
            return ResponseEntity.ok(
                    foodRequestService.getRequestById(id)
            );

        } catch (RuntimeException e) {

            if ("Food request not found".equals(e.getMessage())) {
                return ResponseEntity.status(404).body(e.getMessage());
            }

            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // Provider pickup verification code verify karega
    @PutMapping("/verify/{requestId}/{providerId}")
    public ResponseEntity<?> verifyPickupCode(
            @PathVariable Long requestId,
            @PathVariable Long providerId,
            @RequestBody Map<String, String> body) {

        try {
            String enteredCode = body.get("pickupCode");

            foodRequest completedRequest =
                    foodRequestService.verifyPickupCode(
                            requestId,
                            providerId,
                            enteredCode
                    );

            return ResponseEntity.ok(
                    Map.of(
                            "message", "Food pickup verified successfully",
                            "requestId", completedRequest.getId(),
                            "status", completedRequest.getStatus(),
                            "completedAt", completedRequest.getCompletedAt()
                    )
            );

        } catch (RuntimeException e) {

            if ("Food request not found".equals(e.getMessage())
                    || "Food not found".equals(e.getMessage())) {
                return ResponseEntity.status(404).body(e.getMessage());
            }

            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
}
