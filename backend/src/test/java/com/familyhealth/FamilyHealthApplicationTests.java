package com.familyhealth;

import com.familyhealth.common.web.SystemHealthController;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
class FamilyHealthApplicationTests {

    @Autowired
    private SystemHealthController healthController;

    @Test
    void contextLoadsAndDatabaseIsReachable() {
        var health = healthController.health();
        assertThat(health.status()).isEqualTo("UP");
        assertThat(health.database()).isEqualTo("CONNECTED");
    }
}