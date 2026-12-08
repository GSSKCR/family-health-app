package com.familyhealth.family;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

public interface MemberPatientPermissionRepository extends JpaRepository<MemberPatientPermission, UUID> {}