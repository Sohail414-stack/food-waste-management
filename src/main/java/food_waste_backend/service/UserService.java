package food_waste_backend.service;

import food_waste_backend.entity.user;
import food_waste_backend.Repository.userRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class UserService {

    private final userRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(userRepository userRepository,
                       PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public user registerUser(user user) {

        if (userRepository.findByEmail(user.getEmail()).isPresent()) {
            throw new RuntimeException("Email already registered");
        }

        // Password ko hash karke database mein save karna
        user.setPassword(passwordEncoder.encode(user.getPassword()));

        return userRepository.save(user);
    }

    public user loginUser(String email, String password) {

        user existingUser = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));

        // Plain password ko hashed password se compare karna
        if (!passwordEncoder.matches(password, existingUser.getPassword())) {
            throw new RuntimeException("Invalid password");
        }

        return existingUser;
    }
}