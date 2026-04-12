import styles from './SectionNav.module.css';

interface SectionNavProps {
  sections: { id: string; label: string }[];
  activeSection: string;
  onSectionClick: (id: string) => void;
}

export function SectionNav({ sections, activeSection, onSectionClick }: SectionNavProps) {
  const handleClick = (id: string) => {
    onSectionClick(id);
    const element = document.getElementById(id);
    if (element) {
      const offset = 140; // header (72px) + nav (~48px) + gap
      const top = element.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top, behavior: 'smooth' });
    }
  };

  return (
    <nav className={styles.nav}>
      {sections.map((section) => (
        <button
          key={section.id}
          className={`${styles.link} ${activeSection === section.id ? styles.active : ''}`}
          onClick={() => handleClick(section.id)}
          type="button"
        >
          {section.label}
        </button>
      ))}
    </nav>
  );
}
