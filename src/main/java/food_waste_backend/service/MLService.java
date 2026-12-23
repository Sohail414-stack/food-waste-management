
package food_waste_backend.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;

import java.util.Map;

@Service
public class MLService {

    private final WebClient webClient;

    public MLService(
            @Value("${ML_SERVICE_URL:http://localhost:5000}")
            String mlServiceUrl
    ) {
        this.webClient = WebClient.builder()
                .baseUrl(mlServiceUrl)
                .build();
    }

    public Double predictShelfLife(
            String foodName,
            String description,
            String categoryName
    ) {

        Map<String, String> request = Map.of(
                "foodName", foodName,
                "description", description == null ? "" : description,
                "categoryName", categoryName == null ? "" : categoryName
        );

        Map response = webClient
                .post()
                .uri("/predict")
                .bodyValue(request)
                .retrieve()
                .bodyToMono(Map.class)
                .block();

        if (response == null ||
                !(response.get("predictedShelfLifeDays") instanceof Number)) {
            throw new IllegalStateException(
                    "Invalid response received from ML service"
            );
        }

        return ((Number) response.get("predictedShelfLifeDays"))
                .doubleValue();
    }
}
