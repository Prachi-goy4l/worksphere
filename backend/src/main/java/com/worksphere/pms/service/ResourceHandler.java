package com.worksphere.pms.service;

import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;

import java.util.Map;
import java.util.Optional;

/** One REST collection (/users, /projects, ...) with the JSON shape used by the React app. */
public interface ResourceHandler {

    String name();

    ArrayNode list(Map<String, String> filters);

    Optional<ObjectNode> get(String id);

    ObjectNode create(ObjectNode json);

    Optional<ObjectNode> replace(String id, ObjectNode json);

    Optional<ObjectNode> patch(String id, ObjectNode json);

    boolean delete(String id);
}
