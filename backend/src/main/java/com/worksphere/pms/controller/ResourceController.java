package com.worksphere.pms.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.worksphere.pms.service.ResourceHandler;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * REST API used by the React app (same URLs the old JSON Server exposed):
 *   GET    /{collection}            list (optional ?field=value filters)
 *   GET    /{collection}/{id}       one record
 *   POST   /{collection}            create
 *   PUT    /{collection}/{id}       replace
 *   PATCH  /{collection}/{id}       partial update
 *   DELETE /{collection}/{id}       delete
 */
@RestController
public class ResourceController {

    private final Map<String, ResourceHandler> handlers = new HashMap<>();
    private final ObjectMapper mapper;

    public ResourceController(List<ResourceHandler> handlerList, ObjectMapper mapper) {
        handlerList.forEach(handler -> handlers.put(handler.name(), handler));
        this.mapper = mapper;
    }

    private ResponseEntity<Object> notFound() {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(mapper.createObjectNode());
    }

    private ResponseEntity<Object> badBody() {
        return ResponseEntity.badRequest().body(mapper.createObjectNode().put("error", "Body must be a JSON object"));
    }

    @GetMapping("/{collection}")
    public ResponseEntity<Object> list(@PathVariable String collection,
                                       @RequestParam Map<String, String> params) {
        ResourceHandler handler = handlers.get(collection);
        if (handler == null) {
            return notFound();
        }
        return ResponseEntity.ok(handler.list(new LinkedHashMap<>(params)));
    }

    @GetMapping("/{collection}/{id}")
    public ResponseEntity<Object> get(@PathVariable String collection, @PathVariable String id) {
        ResourceHandler handler = handlers.get(collection);
        if (handler == null) {
            return notFound();
        }
        return handler.get(id).<ResponseEntity<Object>>map(ResponseEntity::ok).orElseGet(this::notFound);
    }

    @PostMapping("/{collection}")
    public ResponseEntity<Object> create(@PathVariable String collection, @RequestBody JsonNode body) {
        ResourceHandler handler = handlers.get(collection);
        if (handler == null) {
            return notFound();
        }
        if (!body.isObject()) {
            return badBody();
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(handler.create((ObjectNode) body));
    }

    @PutMapping("/{collection}/{id}")
    public ResponseEntity<Object> replace(@PathVariable String collection, @PathVariable String id,
                                          @RequestBody JsonNode body) {
        ResourceHandler handler = handlers.get(collection);
        if (handler == null) {
            return notFound();
        }
        if (!body.isObject()) {
            return badBody();
        }
        return handler.replace(id, (ObjectNode) body)
                .<ResponseEntity<Object>>map(ResponseEntity::ok).orElseGet(this::notFound);
    }

    @PatchMapping("/{collection}/{id}")
    public ResponseEntity<Object> patch(@PathVariable String collection, @PathVariable String id,
                                        @RequestBody JsonNode body) {
        ResourceHandler handler = handlers.get(collection);
        if (handler == null) {
            return notFound();
        }
        if (!body.isObject()) {
            return badBody();
        }
        return handler.patch(id, (ObjectNode) body)
                .<ResponseEntity<Object>>map(ResponseEntity::ok).orElseGet(this::notFound);
    }

    @DeleteMapping("/{collection}/{id}")
    public ResponseEntity<Object> delete(@PathVariable String collection, @PathVariable String id) {
        ResourceHandler handler = handlers.get(collection);
        if (handler == null) {
            return notFound();
        }
        return handler.delete(id) ? ResponseEntity.ok(mapper.createObjectNode()) : notFound();
    }
}
