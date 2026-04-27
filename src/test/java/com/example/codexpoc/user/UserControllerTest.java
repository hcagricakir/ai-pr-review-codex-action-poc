package com.example.codexpoc.user;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class UserControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void createsAndReadsUser() throws Exception {
        String location = mockMvc.perform(post("/api/users")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "name": "Ada Lovelace",
                      "email": "ADA@example.com"
                    }
                    """))
            .andExpect(status().isCreated())
            .andExpect(header().string("Location", containsString("/api/users/")))
            .andExpect(jsonPath("$.name").value("Ada Lovelace"))
            .andExpect(jsonPath("$.email").value("ada@example.com"))
            .andReturn()
            .getResponse()
            .getHeader("Location");

        mockMvc.perform(get(location))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.email").value("ada@example.com"));
    }

    @Test
    void updatesUser() throws Exception {
        String location = createUser("Grace Hopper", "grace@example.com");

        mockMvc.perform(put(location)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "name": "Rear Admiral Grace Hopper",
                      "email": "GRACE.HOPPER@example.com"
                    }
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.name").value("Rear Admiral Grace Hopper"))
            .andExpect(jsonPath("$.email").value("grace.hopper@example.com"));
    }

    @Test
    void rejectsDuplicateEmail() throws Exception {
        createUser("Ada Lovelace", "ada@example.com");

        mockMvc.perform(post("/api/users")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "name": "Another Ada",
                      "email": "ADA@example.com"
                    }
                    """))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.message").value("Email already exists: ada@example.com"));
    }

    @Test
    void validatesCreateRequest() throws Exception {
        mockMvc.perform(post("/api/users")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "name": "",
                      "email": "not-an-email"
                    }
                    """))
            .andExpect(status().isBadRequest());
    }

    @Test
    void deletesUser() throws Exception {
        String location = createUser("Katherine Johnson", "katherine@example.com");

        mockMvc.perform(delete(location))
            .andExpect(status().isNoContent());

        mockMvc.perform(get(location))
            .andExpect(status().isNotFound());
    }

    private String createUser(String name, String email) throws Exception {
        return mockMvc.perform(post("/api/users")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "name": "%s",
                      "email": "%s"
                    }
                    """.formatted(name, email)))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getHeader("Location");
    }
}
