package com.worksphere.pms.repository;

import com.worksphere.pms.model.Note;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NoteRepository extends JpaRepository<Note, Long> {
}
