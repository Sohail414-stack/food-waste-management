
package food_waste_backend.Repository;

import food_waste_backend.entity.food;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

import java.time.LocalDateTime;
import java.util.List;

public interface foodRepository extends JpaRepository<food, Long> {

    // Provider ke saare food items
    List<food> findByProviderId(Long providerId);

    // Status ke according food items
    List<food> findByStatus(String status);

    // Available quantity aur expiry ke according food
    List<food> findByStatusAndQuantityGreaterThanAndExpiryDateAfter(
            String status,
            int quantity,
            LocalDateTime currentDateTime
    );

    // Provider ke food items status ke according
    List<food> findByProviderIdAndStatus(
            Long providerId,
            String status
    );

    // Pessimistic Write Lock
    // Ek transaction mein food row ko lock karega
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT f FROM food f WHERE f.id = :foodId")
    food findByIdForUpdate(@Param("foodId") Long foodId);
}
