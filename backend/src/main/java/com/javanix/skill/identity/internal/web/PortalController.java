package com.javanix.skill.identity.internal.web;

import com.javanix.portal.identity.PortalProperties;
import com.javanix.skill.api.PortalApi;
import com.javanix.skill.api.model.Portal;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

@RestController
class PortalController implements PortalApi {

    private final PortalProperties portal;

    PortalController(PortalProperties portal) {
        this.portal = portal;
    }

    @Override
    public ResponseEntity<Portal> getPortal() {
        return ResponseEntity.ok(new Portal(portal.appsUrl()));
    }
}
