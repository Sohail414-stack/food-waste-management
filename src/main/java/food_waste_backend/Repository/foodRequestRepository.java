package food_waste_backend.Repository;

import food_waste_backend.entity.foodRequest;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

import java.util.List;

public interface foodRequestRepository
        extends JpaRepository<foodRequest, Long> {

    // Receiver ki saari requests
    List<foodRequest> findByReceiverId(Long receiverId);

    // Kisi food ki saari requests
    List<foodRequest> findByFoodId(Long foodId);

    // Status ke according requests
    List<foodRequest> findByStatus(String status);

    // Provider ke food ki requests
    List<foodRequest> findByFoodIdIn(List<Long> foodIds);

    // Food IDs aur status ke according requests
    List<foodRequest> findByFoodIdInAndStatus(
            List<Long> foodIds,
            String status
    );

    // Check active requests for a food item
    boolean existsByFoodIdAndStatusIn(
            Long foodId,
            List<String> statuses
    );

    // Request ID ke according Pessimistic Write Lock
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM foodRequest r WHERE r.id = :requestId")
    foodRequest findByIdForUpdate(
            @Param("requestId") Long requestId
    );
}