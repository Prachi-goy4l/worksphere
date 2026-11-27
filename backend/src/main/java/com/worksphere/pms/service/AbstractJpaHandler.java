package com.worksphere.pms.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.Optional;

/** Shared CRUD logic; subclasses map between JSON and the entity. */
@Transactional
public abstract class AbstractJpaHandler<E> implements ResourceHandler {

    protected final ObjectMapper mapper;

    protected AbstractJpaHandler(ObjectMapper mapper) {
        this.mapper = mapper;
    }

    protected abstract JpaRepository<E, Long> repository();

    protected abstract E newEntity();

    /** Copies JSON values into the entity. full=true is a PUT/POST, false is a PATCH. */
    protected abstract void apply(E entity, ObjectNode json, boolean full);

    protected abstract ObjectNode toJson(E entity);

    /** Hook for relations that need the entity to be saved first. */
    protected void afterSave(E entity, ObjectNode json, boolean full) {
    }

    protected void beforeDelete(E entity) {
    }

    protected ObjectNode newNode() {
        return mapper.createObjectNode();
    }

    private Optional<E> find(String id) {
        Long key = JsonUtil.toLong(mapper.getNodeFactory().textNode(id));
        return key == null ? Optional.empty() : repository().findById(key);
    }

    @Override
    @Transactional(readOnly = true)
    public ArrayNode list(Map<String, String> filters) {
        ArrayNode result = mapper.createArrayNode();
        for (E entity : repository().findAll(Sort.by("id"))) {
            ObjectNode node = toJson(entity);
            if (matches(node, filters)) {
                result.add(node);
            }
        }
        return result;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<ObjectNode> get(String id) {
        return find(id).map(this::toJson);
    }

    @Override
    public ObjectNode create(ObjectNode json) {
        E entity = newEntity();
        apply(entity, json, true);
        entity = repository().saveAndFlush(entity);
        afterSave(entity, json, true);
        repository().flush();
        return toJson(entity);
    }

    @Override
    public Optional<ObjectNode> replace(String id, ObjectNode json) {
        return find(id).map(entity -> {
            apply(entity, json, true);
            repository().saveAndFlush(entity);
            afterSave(entity, json, true);
            repository().flush();
            return toJson(entity);
        });
    }

    @Override
    public Optional<ObjectNode> patch(String id, ObjectNode json) {
        return find(id).map(entity -> {
            apply(entity, json, false);
            repository().saveAndFlush(entity);
            afterSave(entity, json, false);
            repository().flush();
            return toJson(entity);
        });
    }

    @Override
    public boolean delete(String id) {
        Optional<E> entity = find(id);
        if (entity.isEmpty()) {
            return false;
        }
        beforeDelete(entity.get());
        repository().delete(entity.get());
        repository().flush();
        return true;
    }

    /** ?field=value filtering, like JSON Server (arrays match when they contain the value). */
    private boolean matches(ObjectNode node, Map<String, String> filters) {
        if (filters == null) {
            return true;
        }
        for (Map.Entry<String, String> filter : filters.entrySet()) {
            if (filter.getKey().startsWith("_")) {
                continue;
            }
            JsonNode value = node.get(filter.getKey());
            if (value == null || value.isNull()) {
                return false;
            }
            boolean ok = false;
            if (value.isArray()) {
                for (JsonNode item : value) {
                    if (item.asText().equalsIgnoreCase(filter.getValue())) {
                        ok = true;
                        break;
                    }
                }
            } else {
                ok = value.asText().equalsIgnoreCase(filter.getValue());
            }
            if (!ok) {
                return false;
            }
        }
        return true;
    }
}
