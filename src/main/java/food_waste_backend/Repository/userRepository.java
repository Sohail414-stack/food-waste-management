package food_waste_backend.Repository;

import food_waste_backend.entity.user;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface userRepository extends JpaRepository<user, Long> {

    Optional<user> findByEmail(String email);
}