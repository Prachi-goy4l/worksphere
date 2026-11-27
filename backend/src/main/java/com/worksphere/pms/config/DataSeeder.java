package com.worksphere.pms.config;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.worksphere.pms.repository.ProjectRepository;
import com.worksphere.pms.repository.UserRepository;
import com.worksphere.pms.service.ResourceHandler;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.InputStream;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Inserts the sample data (seed.json) the first time the app starts on an empty database.
 * Records are inserted in the order below, so the generated ids match the ids used in seed.json.
 */
@Component
public class DataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private static final List<String> ORDER = List.of(
            "projects", "users", "teamMembers", "tasks",
            "meetings", "meetingRequests", "notifications", "notes");

    private final Map<String, ResourceHandler> handlers = new HashMap<>();
    private final ObjectMapper mapper;
    private final UserRepository users;
    private final ProjectRepository projects;

    public DataSeeder(List<ResourceHandler> handlerList, ObjectMapper mapper,
                      UserRepository users, ProjectRepository projects) {
        handlerList.forEach(handler -> handlers.put(handler.name(), handler));
        this.mapper = mapper;
        this.users = users;
        this.projects = projects;
    }

    @Override
    public void run(String... args) throws Exception {
        if (users.count() > 0 || projects.count() > 0) {
            return; // database already has data
        }

        try (InputStream input = new ClassPathResource("seed.json").getInputStream()) {
            JsonNode root = mapper.readTree(input);
            for (String collection : ORDER) {
                JsonNode records = root.get(collection);
                if (records == null || !records.isArray()) {
                    continue;
                }
                for (JsonNode record : records) {
                    ObjectNode created = handlers.get(collection).create((ObjectNode) record);
                    if (!created.path("id").asText().equals(record.path("id").asText())) {
                        log.warn("Seed id mismatch in {}: expected {} but got {}",
                                collection, record.path("id").asText(), created.path("id").asText());
                    }
                }
                log.info("Seeded {} {}", records.size(), collection);
            }
        }
    }
}
