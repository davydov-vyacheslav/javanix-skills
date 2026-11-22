package com.javanix.skill.common;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * The generic advice over a real MockMvc dispatch. A test-only controller (nested, hence not component-scanned)
 * throws the exceptions no REST path reaches yet.
 */
class ProblemAdviceTests {

    @RestController
    static class Throwing {

        @GetMapping("/invalid")
        String invalid() {
            throw new InvalidRequestException(List.of(new Violation("title", "must not be blank")));
        }

        @GetMapping("/missing")
        String missing() {
            throw new NotFoundException();
        }
    }

    private final MockMvc mvc = MockMvcBuilders.standaloneSetup(new Throwing()).setControllerAdvice(new ProblemAdvice())
            .build();

    @Test
    void bothInvalidRequestVariantsShareTheDetailText() throws Exception {
        mvc.perform(get("/invalid")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("validation"))
                .andExpect(jsonPath("$.detail").value("Invalid request."))
                .andExpect(jsonPath("$.errors[0].field").value("title"));
    }

    @Test
    void notFoundIs404WithTheNotFoundCode() throws Exception {
        mvc.perform(get("/missing")).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("not_found"));
    }
}
