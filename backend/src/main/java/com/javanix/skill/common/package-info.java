/**
 * Shared kernel: generic domain exceptions and the one problem+json advice that maps them. An open module, so any
 * module may use everything here; it depends on no other module.
 */
@ApplicationModule(displayName = "Common", type = ApplicationModule.Type.OPEN)
package com.javanix.skill.common;

import org.springframework.modulith.ApplicationModule;
