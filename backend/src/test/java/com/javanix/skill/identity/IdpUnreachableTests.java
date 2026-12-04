package com.javanix.skill.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.javanix.portal.testkit.TestPostgres;
import java.io.IOException;
import java.net.ServerSocket;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

/** No discovery at startup: the app boots and redirects to sign-in while the IdP is down. Own context on purpose. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestPostgres.class)
class IdpUnreachableTests {

    @DynamicPropertySource
    static void closedIdp(DynamicPropertyRegistry registry) throws IOException {
        int port;
        try (var socket = new ServerSocket(0)) {
            port = socket.getLocalPort();
        }
        registry.add("portal.auth.idp.issuer", () -> "http://127.0.0.1:" + port);
        registry.add("portal.auth.idp.client-id", () -> "skills");
        registry.add("portal.auth.idp.client-secret", () -> "s3cret");
    }

    @Autowired MockMvc mvc;

    @Test
    void theContextStartsAndTheSignInRedirectWorks() throws Exception {
        var location = mvc.perform(get("/oauth2/authorization/idp")).andExpect(status().isFound()).andReturn()
                .getResponse().getHeader("Location");
        assertThat(location).contains("/oauth2/authorize?").contains("client_id=skill");
    }
}
