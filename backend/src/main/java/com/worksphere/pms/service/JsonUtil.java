package com.worksphere.pms.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;

import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;

/** Small helpers to read/write the JSON the React app sends and expects. */
public final class JsonUtil {

    private static final DateTimeFormatter HH_MM = DateTimeFormatter.ofPattern("HH:mm");

    private JsonUtil() {
    }

    /** True when a field should be written: always on full replace, else only when sent. */
    public static boolean touch(ObjectNode json, boolean full, String... fields) {
        if (full) {
            return true;
        }
        for (String field : fields) {
            if (json.has(field)) {
                return true;
            }
        }
        return false;
    }

    public static String text(ObjectNode json, String... fields) {
        for (String field : fields) {
            JsonNode node = json.get(field);
            if (node != null && !node.isNull()) {
                String value = node.asText();
                if (!value.isBlank()) {
                    return value;
                }
            }
        }
        return null;
    }

    public static String required(ObjectNode json, String field) {
        String value = text(json, field);
        if (value == null || value.trim().isEmpty()) {
            throw new IllegalArgumentException("'" + field + "' is required");
        }
        return value.trim();
    }

    public static Long toLong(JsonNode node) {
        if (node == null || node.isNull()) {
            return null;
        }
        if (node.isNumber()) {
            return node.asLong();
        }
        String value = node.asText().trim();
        if (value.isEmpty()) {
            return null;
        }
        try {
            return Long.valueOf(value);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    public static Long longValue(ObjectNode json, String... fields) {
        for (String field : fields) {
            Long value = toLong(json.get(field));
            if (value != null) {
                return value;
            }
        }
        return null;
    }

    public static Integer intValue(ObjectNode json, String field) {
        Long value = toLong(json.get(field));
        return value == null ? null : value.intValue();
    }

    public static boolean boolValue(ObjectNode json, String field) {
        JsonNode node = json.get(field);
        if (node == null || node.isNull()) {
            return false;
        }
        return node.isBoolean() ? node.asBoolean() : Boolean.parseBoolean(node.asText());
    }

    public static List<Long> longList(ObjectNode json, String field) {
        List<Long> result = new ArrayList<>();
        JsonNode node = json.get(field);
        if (node != null && node.isArray()) {
            for (JsonNode item : node) {
                Long value = toLong(item);
                if (value != null && !result.contains(value)) {
                    result.add(value);
                }
            }
        }
        return result;
    }

    public static List<String> stringList(ObjectNode json, String field) {
        List<String> result = new ArrayList<>();
        JsonNode node = json.get(field);
        if (node != null && node.isArray()) {
            for (JsonNode item : node) {
                if (!item.isNull() && !item.asText().isBlank()) {
                    result.add(item.asText());
                }
            }
        }
        return result;
    }

    // ---------------------------------------------------------- date / time

    public static LocalDate date(ObjectNode json, String field) {
        String value = text(json, field);
        if (value == null) {
            return null;
        }
        try {
            return LocalDate.parse(value.trim());
        } catch (Exception e) {
            throw new IllegalArgumentException("'" + field + "' must be a date like 2026-12-31");
        }
    }

    public static LocalTime time(ObjectNode json, String field) {
        String value = text(json, field);
        if (value == null) {
            return null;
        }
        try {
            return LocalTime.parse(value.trim());
        } catch (Exception e) {
            throw new IllegalArgumentException("'" + field + "' must be a time like 14:30");
        }
    }

    public static Instant instant(ObjectNode json, String field) {
        String value = text(json, field);
        if (value == null) {
            return null;
        }
        value = value.trim();
        try {
            return Instant.parse(value);
        } catch (Exception ignored) {
            // try other common formats
        }
        try {
            return OffsetDateTime.parse(value).toInstant();
        } catch (Exception ignored) {
            // continue
        }
        try {
            return LocalDateTime.parse(value).toInstant(ZoneOffset.UTC);
        } catch (Exception ignored) {
            // continue
        }
        try {
            return LocalDate.parse(value).atStartOfDay(ZoneOffset.UTC).toInstant();
        } catch (Exception e) {
            throw new IllegalArgumentException("'" + field + "' must be an ISO date-time");
        }
    }

    // --------------------------------------------------------------- output

    public static void put(ObjectNode out, String field, String value) {
        if (value != null) {
            out.put(field, value);
        }
    }

    public static void putId(ObjectNode out, String field, Long value) {
        if (value != null) {
            out.put(field, String.valueOf(value));
        }
    }

    public static void put(ObjectNode out, String field, Integer value) {
        if (value != null) {
            out.put(field, value);
        }
    }

    public static void put(ObjectNode out, String field, LocalDate value) {
        if (value != null) {
            out.put(field, value.toString());
        }
    }

    public static void put(ObjectNode out, String field, LocalTime value) {
        if (value != null) {
            out.put(field, value.format(HH_MM));
        }
    }

    public static void put(ObjectNode out, String field, Instant value) {
        if (value != null) {
            out.put(field, value.toString());
        }
    }

    public static void putIds(ObjectMapper mapper, ObjectNode out, String field, Collection<Long> ids) {
        ArrayNode array = mapper.createArrayNode();
        ids.stream().filter(Objects::nonNull).sorted().forEach(id -> array.add(String.valueOf(id)));
        out.set(field, array);
    }

    public static void putOrderedIds(ObjectMapper mapper, ObjectNode out, String field, Collection<Long> ids) {
        ArrayNode array = mapper.createArrayNode();
        ids.stream().filter(Objects::nonNull).forEach(id -> array.add(String.valueOf(id)));
        out.set(field, array);
    }

    public static void putStrings(ObjectMapper mapper, ObjectNode out, String field, Collection<String> values) {
        ArrayNode array = mapper.createArrayNode();
        values.forEach(array::add);
        out.set(field, array);
    }
}
