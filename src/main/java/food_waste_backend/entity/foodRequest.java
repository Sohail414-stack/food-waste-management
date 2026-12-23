
package food_waste_backend.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "food_request")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class foodRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "food_id", nullable = false)
    private Long foodId;

    @Column(name = "receiver_id", nullable = false)
    private Long receiverId;

    @Column(nullable = false)
    private Integer quantity;

    @Column(name = "request_date", nullable = false)
    private LocalDateTime requestDate;

    @Column(nullable = false)
    private String status;

    // Unique food pickup verification code
    @Column(name = "pickup_code", length = 6)
    private String pickupCode;

    // Food collection completion time
    @Column(name = "completed_at")
    private LocalDateTime completedAt;
}
