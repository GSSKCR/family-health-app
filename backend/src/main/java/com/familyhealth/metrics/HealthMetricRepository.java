package com.familyhealth.metrics;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface HealthMetricRepository extends JpaRepository<HealthMetric, UUID> {
    List<HealthMetric> findByPatientProfileIdOrderByMeasuredAtDescCreatedAtDesc(UUID patientProfileId);
    List<HealthMetric> findByPatientProfileIdAndMetricTypeOrderByMeasuredAtDescCreatedAtDesc(UUID patientProfileId, String metricType);
}