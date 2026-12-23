
package food_waste_backend.dto;

public class ReceiverFoodHistorySummaryDTO {

    private Long receiverId;
    private long totalRequests;
    private long acceptedRequests;
    private long pendingRequests;
    private long cancelledRequests;
    private long rejectedRequests;
    private long totalAcceptedQuantity;

    public ReceiverFoodHistorySummaryDTO(
            Long receiverId,
            long totalRequests,
            long acceptedRequests,
            long pendingRequests,
            long cancelledRequests,
            long rejectedRequests,
            long totalAcceptedQuantity) {

        this.receiverId = receiverId;
        this.totalRequests = totalRequests;
        this.acceptedRequests = acceptedRequests;
        this.pendingRequests = pendingRequests;
        this.cancelledRequests = cancelledRequests;
        this.rejectedRequests = rejectedRequests;
        this.totalAcceptedQuantity = totalAcceptedQuantity;
    }

    public Long getReceiverId() {
        return receiverId;
    }

    public long getTotalRequests() {
        return totalRequests;
    }

    public long getAcceptedRequests() {
        return acceptedRequests;
    }

    public long getPendingRequests() {
        return pendingRequests;
    }

    public long getCancelledRequests() {
        return cancelledRequests;
    }

    public long getRejectedRequests() {
        return rejectedRequests;
    }

    public long getTotalAcceptedQuantity() {
        return totalAcceptedQuantity;
    }
}
