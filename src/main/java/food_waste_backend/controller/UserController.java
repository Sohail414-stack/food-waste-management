
package food_waste_backend.controller;

import food_waste_backend.entity.user;
import food_waste_backend.dto.LoginRequest;
import food_waste_backend.service.UserService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    // Password ko response mein include nahi karna hai
    private Map<String, Object> safeUserResponse(user user) {
        Map<String, Object> response = new LinkedHashMap<>();

        response.put("id", user.getId());
        response.put("name", user.getName());
        response.put("email", user.getEmail());
        response.put("phone", user.getPhone());
        response.put("address", user.getAddress());
        response.put("role", user.getRole());

        return response;
    }

    // User Registration
    @PostMapping("/register")
    public ResponseEntity<?> registerUser(@RequestBody user user) {
        try {
            user savedUser = userService.registerUser(user);

            return ResponseEntity
                    .ok(safeUserResponse(savedUser));

        } catch (RuntimeException e) {

            if ("Email already registered".equals(e.getMessage())) {
                return ResponseEntity
                        .status(409)
                        .body("Email already registered");
            }

            return ResponseEntity
                    .internalServerError()
                    .body("Registration failed");
        }
    }

    // User Login
    @PostMapping("/login")
    public ResponseEntity<?> loginUser(
            @RequestBody LoginRequest loginRequest) {

        try {
            user loggedInUser = userService.loginUser(
                    loginRequest.getEmail(),
                    loginRequest.getPassword()
            );

            return ResponseEntity
                    .ok(safeUserResponse(loggedInUser));

        } catch (RuntimeException e) {

            if ("User not found".equals(e.getMessage())
                    || "Invalid password".equals(e.getMessage())) {

                return ResponseEntity
                        .status(401)
                        .body("Invalid email or password");
            }

            return ResponseEntity
                    .internalServerError()
                    .body("Login failed");
        }
    }
}
