
package food_waste_backend.dto;

public class ProviderDashboardDTO {

    private Long providerId;
    private long totalFoodItems;
    private long availableFoodItems;
    private long reservedFoodItems;
    private long totalAvailableQuantity;
    private long pendingRequests;
    private long acceptedRequests;
    private long rejectedRequests;

    public ProviderDashboardDTO(
            Long providerId,
            long totalFoodItems,
            long availableFoodItems,
            long reservedFoodItems,
            long totalAvailableQuantity,
            long pendingRequests,
            long acceptedRequests,
            long rejectedRequests) {

        this.providerId = providerId;
        this.totalFoodItems = totalFoodItems;
        this.availableFoodItems = availableFoodItems;
        this.reservedFoodItems = reservedFoodItems;
        this.totalAvailableQuantity = totalAvailableQuantity;
        this.pendingRequests = pendingRequests;
        this.acceptedRequests = acceptedRequests;
        this.rejectedRequests = rejectedRequests;
    }

    public Long getProviderId() {
        return providerId;
    }

    public long getTotalFoodItems() {
        return totalFoodItems;
    }

    public long getAvailableFoodItems() {
        return availableFoodItems;
    }

    public long getReservedFoodItems() {
        return reservedFoodItems;
    }

    public long getTotalAvailableQuantity() {
        return totalAvailableQuantity;
    }

    public long getPendingRequests() {
        return pendingRequests;
    }

    public long getAcceptedRequests() {
        return acceptedRequests;
    }

    public long getRejectedRequests() {
        return rejectedRequests;
    }
}
