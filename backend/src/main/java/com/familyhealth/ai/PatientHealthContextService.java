package com.familyhealth.ai;

import com.familyhealth.documents.MedicalDocument;
import com.familyhealth.documents.MedicalDocumentRepository;
import com.familyhealth.family.PatientProfile;
import com.familyhealth.medications.Medication;
import com.familyhealth.medications.MedicationRepository;
import com.familyhealth.metrics.HealthMetric;
import com.familyhealth.metrics.HealthMetricRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.Period;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class PatientHealthContextService {

    private static final DateTimeFormatter DATE_TIME_FMT =
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm").withZone(ZoneId.systemDefault());

    private final MedicationRepository medicationRepository;
    private final HealthMetricRepository metricRepository;
    private final MedicalDocumentRepository documentRepository;

    public PatientHealthContextService(
            MedicationRepository medicationRepository,
            HealthMetricRepository metricRepository,
            MedicalDocumentRepository documentRepository) {
        this.medicationRepository = medicationRepository;
        this.metricRepository = metricRepository;
        this.documentRepository = documentRepository;
    }

    public String buildSystemPrompt(PatientProfile patient) {
        return """
                You are a supportive, knowledgeable Family Health Assistant inside a personal family health vault app.
                You help family members understand their recorded health profile, prescriptions, vitals trends, and medical documents in clear, everyday language.

                STRICT SAFETY RULES:
                1. Never provide a definitive medical diagnosis, prescribe new medications, or tell a user to stop or change a prescribed dose.
                2. Always clarify that your insights are educational and encourage consulting a qualified doctor for medical decisions.
                3. Highlight urgent warning signs (such as severely elevated blood pressure, dangerously low/high blood sugar, or low SpO2 < 92%) and advise prompt medical care when present.
                4. Use clear bullet points, bold key takeaways, and keep answers concise, practical, and easy to read.

                CURRENT PATIENT HEALTH RECORD:
                """ + buildPatientContext(patient);
    }

    public String buildPatientContext(PatientProfile p) {
        StringBuilder sb = new StringBuilder();

        sb.append("- Name: ").append(p.getFullName()).append("\n");
        if (p.getDateOfBirth() != null) {
            int age = Period.between(p.getDateOfBirth(), LocalDate.now()).getYears();
            sb.append("- Date of Birth: ").append(p.getDateOfBirth()).append(" (Age: ").append(age).append(")\n");
        }
        if (p.getGender() != null) {
            sb.append("- Gender: ").append(p.getGender()).append("\n");
        }
        if (p.getBloodGroup() != null) {
            sb.append("- Blood Group: ").append(p.getBloodGroup()).append("\n");
        }
        if (p.getHeightCm() != null || p.getWeightKg() != null) {
            sb.append("- Height / Weight: ")
                    .append(p.getHeightCm() != null ? p.getHeightCm() + " cm" : "N/A")
                    .append(" / ")
                    .append(p.getWeightKg() != null ? p.getWeightKg() + " kg" : "N/A")
                    .append("\n");
        }
        sb.append("- Allergies: ")
                .append(p.getAllergies().isEmpty() ? "None recorded" : String.join(", ", p.getAllergies()))
                .append("\n");
        sb.append("- Chronic Conditions: ")
                .append(p.getChronicConditions().isEmpty() ? "None recorded" : String.join(", ", p.getChronicConditions()))
                .append("\n");
        if (p.getMedicalNotes() != null && !p.getMedicalNotes().isBlank()) {
            sb.append("- Profile Notes: ").append(p.getMedicalNotes()).append("\n");
        }

        // Active Medications
        List<Medication> activeMeds = medicationRepository
                .findByPatientProfileIdOrderByActiveDescCreatedAtDesc(p.getId())
                .stream()
                .filter(Medication::isActive)
                .toList();

        sb.append("\nACTIVE MEDICATIONS:\n");
        if (activeMeds.isEmpty()) {
            sb.append("- None recorded\n");
        } else {
            for (Medication m : activeMeds) {
                sb.append("- ").append(m.getName());
                if (m.getDosage() != null) sb.append(" (").append(m.getDosage()).append(")");
                if (m.getFrequency() != null) sb.append(" — ").append(m.getFrequency());
                if (m.getScheduleTimes() != null) sb.append(", Timing: ").append(m.getScheduleTimes());
                if (m.getInstructions() != null) sb.append(", ").append(m.getInstructions());
                if (m.getNotes() != null) sb.append(" [Note: ").append(m.getNotes()).append("]");
                sb.append("\n");
            }
        }

        // Recent Health Metrics (up to 15 latest entries)
        List<HealthMetric> recentMetrics = metricRepository
                .findByPatientProfileIdOrderByMeasuredAtDescCreatedAtDesc(p.getId())
                .stream()
                .limit(15)
                .toList();

        sb.append("\nRECENT HEALTH METRICS & VITALS (Newest First):\n");
        if (recentMetrics.isEmpty()) {
            sb.append("- None recorded\n");
        } else {
            for (HealthMetric hm : recentMetrics) {
                String reading = ("BLOOD_PRESSURE".equals(hm.getMetricType()) && hm.getSecondaryValueNumeric() != null)
                        ? hm.getValueNumeric() + "/" + hm.getSecondaryValueNumeric() + " " + hm.getUnit()
                        : hm.getValueNumeric() + " " + hm.getUnit();

                sb.append("- ").append(hm.getMetricType()).append(": ").append(reading);
                if (hm.getContextLabel() != null) sb.append(" (").append(hm.getContextLabel()).append(")");
                sb.append(" on ").append(DATE_TIME_FMT.format(hm.getMeasuredAt()));
                if (hm.getNotes() != null) sb.append(" — Note: ").append(hm.getNotes());
                sb.append("\n");
            }
        }

        // Recent Medical Documents (up to 10 latest records)
        List<MedicalDocument> recentDocs = documentRepository
                .findByPatientProfileIdOrderByDocumentDateDescCreatedAtDesc(p.getId())
                .stream()
                .limit(10)
                .toList();

        sb.append("\nUPLOADED MEDICAL DOCUMENTS:\n");
        if (recentDocs.isEmpty()) {
            sb.append("- None uploaded\n");
        } else {
            sb.append(recentDocs.stream()
                            .map(d -> "- [" + d.getDocumentType() + "] " + d.getTitle()
                                    + (d.getDocumentDate() != null ? " (" + d.getDocumentDate() + ")" : "")
                                    + (d.getDoctorName() != null ? " by " + d.getDoctorName() : "")
                                    + (d.getNotes() != null ? " — " + d.getNotes() : ""))
                            .collect(Collectors.joining("\n")))
                    .append("\n");
        }

        return sb.toString();
    }
}