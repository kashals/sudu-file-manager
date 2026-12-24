package com.sudu.filemanager.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    private static final String DEVICE_ID_SCHEME = "DeviceIdHeader";

    @Bean
    public OpenAPI fileManagerOpenApi() {
        return new OpenAPI()
            .info(new Info()
                .title("SUDU File Management System API")
                .version("1.0.0")
                .description("RESTful workspace and note management API scoped by X-Device-ID."))
            .components(new Components().addSecuritySchemes(
                DEVICE_ID_SCHEME,
                new SecurityScheme()
                    .type(SecurityScheme.Type.APIKEY)
                    .in(SecurityScheme.In.HEADER)
                    .name("X-Device-ID")
                    .description("Client workspace identifier (8-64 alphanumeric, underscore, or hyphen characters).")
            ))
            .addSecurityItem(new SecurityRequirement().addList(DEVICE_ID_SCHEME));
    }
}
