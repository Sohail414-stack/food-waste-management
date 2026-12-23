package food_waste_backend;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

public class PasswordHashGenerator {
    public static void main(String[] args) {
        BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

        String newPassword = System.console().readLine(
                "Enter new password: "
        );

        System.out.println("BCrypt hash: " + encoder.encode(newPassword));
    }
}
