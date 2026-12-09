package com.familyhealth.medications;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "medication_logs")
public class MedicationLog {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "medication_id", nullable = false)
    private UUID medicationId;

    @Column(name = "patient_profile_id", nullable = false)
    private UUID patientProfileId;

    @Column(name = "logged_by_user_id", nullable = false)
    private UUID loggedByUserId;

    @Column(name = "taken_at", nullable = false)
    private Instant takenAt = Instant.now();

    @Column(nullable = false)
    private String status = "TAKEN";

    private String notes;

    public UUID getId() { return id; }
    public UUID getMedicationId() { return medicationId; }
    public void setMedicationId(UUID medicationId) { this.medicationId = medicationId; }
    public UUID getPatientProfileId() { return patientProfileId; }
    public void setPatientProfileId(UUID patientProfileId) { this.patientProfileId = patientProfileId; }
    public UUID getLoggedByUserId() { return loggedByUserId; }
    public void setLoggedByUserId(UUID loggedByUserId) { this.loggedByUserId = loggedByUserId; }
    public Instant getTakenAt() { return takenAt; }
    public void setTakenAt(Instant takenAt) { this.takenAt = takenAt; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
}