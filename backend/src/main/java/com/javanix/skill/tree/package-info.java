/**
 * Module "tree": groups, nodes, dependency edges, status transitions (rules in CLAUDE.md, "Decisions on the model").
 * Sub-packages by feature: {@code item}, {@code edge} (depends on item; {@code TreeService}), {@code common}, {@code web}. Nothing is published yet.
 */
@ApplicationModule(displayName = "Tree", allowedDependencies = {"identity", "settings", "common", "api"})
package com.javanix.skill.tree;

import org.springframework.modulith.ApplicationModule;
