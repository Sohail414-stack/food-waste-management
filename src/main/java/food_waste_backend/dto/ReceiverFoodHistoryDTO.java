
package food_waste_backend.dto;

import java.time.LocalDateTime;

public class ReceiverFoodHistoryDTO {

    private Long requestId;
    private Long foodId;
    private String foodName;
    private Long providerId;
    private String providerName;
    private String providerAddress;
    private Integer quantity;
    private String unit;
    private LocalDateTime requestDate;
    private String status;

    public ReceiverFoodHistoryDTO(
            Long requestId,
            Long foodId,
            String foodName,
            Long providerId,
            String providerName,
            String providerAddress,
            Integer quantity,
            String unit,
            LocalDateTime requestDate,
            String status) {

        this.requestId = requestId;
        this.foodId = foodId;
        this.foodName = foodName;
        this.providerId = providerId;
        this.providerName = providerName;
        this.providerAddress = providerAddress;
        this.quantity = quantity;
        this.unit = unit;
        this.requestDate = requestDate;
        this.status = status;
    }

    public Long getRequestId() {
        return requestId;
    }

    public Long getFoodId() {
        return foodId;
    }

    public String getFoodName() {
        return foodName;
    }

    public Long getProviderId() {
        return providerId;
    }

    public String getProviderName() {
        return providerName;
    }

    public String getProviderAddress() {
        return providerAddress;
    }

    public Integer getQuantity() {
        return quantity;
    }

    public String getUnit() {
        return unit;
    }

    public LocalDateTime getRequestDate() {
        return requestDate;
    }

    public String getStatus() {
        return status;
    }
}
