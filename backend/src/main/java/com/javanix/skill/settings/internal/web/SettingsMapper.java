package com.javanix.skill.settings.internal.web;

import com.javanix.skill.api.model.UserSettings;
import com.javanix.skill.common.ApiMapping;
import com.javanix.skill.settings.internal.UserSettingsView;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring", uses = ApiMapping.class)
interface SettingsMapper {

    UserSettings toSettings(UserSettingsView settings);
}
