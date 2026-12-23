
package food_waste_backend.entity;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "food")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class food {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "provider_id", nullable = false)
    private Long providerId;

    @Column(name = "food_name", nullable = false, length = 100)
    private String foodName;

    @Column(name = "food_type", nullable = false, length = 50)
    private String foodType;

    @Column(name = "category_name", length = 100)
    private String categoryName;

    @Column(nullable = false)
    private Integer quantity;

    @Column(nullable = false, length = 20)
    private String unit;

    @Column(length = 255)
    private String description;

    // ML expiry prediction fields
    @Column(name = "preparation_date")
    private LocalDateTime preparationDate;

    @Column(name = "storage_temperature")
    private Double storageTemperature;

    @Column(name = "storage_condition", length = 50)
    private String storageCondition;

    // Food upload time
    @Column(name = "upload_date", nullable = false)
    private LocalDateTime uploadDate;

    // ML predicted expiry date
    @Column(name = "expiry_date")
    private LocalDateTime expiryDate;

    // AVAILABLE / RESERVED / EXPIRED
    @Column(nullable = false, length = 30)
    private String status;

    // Food pickup location
    @Column(name = "pickup_address", length = 500)
    private String pickupAddress;

    @Column(name = "latitude", precision = 10, scale = 7)
    private BigDecimal latitude;

    @Column(name = "longitude", precision = 10, scale = 7)
    private BigDecimal longitude;
}
