import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

const LINKS = {
  github: 'https://github.com/valerypiot',
  linkedin: 'https://www.linkedin.com/in/valerypiot/',
  huggingface: 'https://huggingface.co/valerypiot',
  website: 'https://valerypiot.com/',
};

function Reveal({
  children,
  delay = 0,
  className = '',
  as: Tag = 'div',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: 'div' | 'article';
}) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -40px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag
      ref={ref as never}
      className={`reveal ${visible ? 'is-visible' : ''} ${className}`.trim()}
      style={{ '--reveal-delay': `${delay}ms` } as CSSProperties}
    >
      {children}
    </Tag>
  );
}

function Nav() {
  return (
    <header className="nav">
      <div className="nav__inner">
        <a className="nav__name" href="#top">
          Valéry Piot
        </a>
        <nav>
          <ul className="nav__links">
            <li>
              <a href="#about">About</a>
            </li>
            <li>
              <a href="#awards">Awards</a>
            </li>
            <li>
              <a href="#skills">Skills</a>
            </li>
            <li>
              <a href="#journey">Journey</a>
            </li>
            <li>
              <a href="#contact">Contact</a>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="hero" id="top">
      <p className="hero__eyebrow">Hello, I'm</p>
      <h1 className="hero__title">Valéry Piot</h1>
      <p className="hero__tagline">
        Where hardware meets software. <em>Robotics.</em>
      </p>
      <div className="hero__actions">
        <a className="btn btn--filled" href="#awards">
          See my work
        </a>
        <a
          className="btn btn--outlined"
          href={LINKS.github}
          target="_blank"
          rel="noreferrer"
        >
          GitHub
        </a>
      </div>
    </section>
  );
}

function About() {
  return (
    <section className="section" id="about">
      <div className="section__inner">
        <Reveal className="about">
          <p>
            I love technology — combining hardware with software and
            automation, like robotics.
          </p>
          <p>
            Co-founder and co-leader of one of the first high-school robotics
            teams in Switzerland, opening the tech field to everyone at our
            school. Our goals are set high.
          </p>
        </Reveal>
      </div>
    </section>
  );
}

const AWARDS = [
  {
    title: 'World Robot Olympiad — European Final',
    prize: '3rd Place + Team Award',
    date: 'Jan – Sep 2025',
    skills:
      'Flutter (Dart) · C++ · Custom ESP32-S3 PCB · 3D design · 100h of 3D printing',
    body: 'Won 3rd place and the Team Award at the European final in Slovenia. Together with my colleague, we built a fully modular and automated vertical farm. I was responsible for the software: a Flutter application controlling the farm, driven by a custom ESP32-S3 PCB programmed in C++.',
  },
  {
    title: 'NASA Space Apps Challenge — Starlab Challenge',
    prize: '1st Place',
    date: 'Lucerne 2025',
    skills: 'Figma · Presentation · Documentation',
    body: 'Won first place with halo, an exoskeleton that increases resistance during movement so astronauts can train through everyday activities — cutting training time and costs. Sensor add-ons support mental (halo M) and physical (halo P) well-being. We were invited to present at the Starlab Interface Conference in Berlin.',
  },
  {
    title: 'Swiss{ai}week',
    prize: '2nd Place + Audience Award',
    date: 'Sep 2025',
    skills: 'Python · Flutter (Dart) · Flask · Firestore',
    body: "Our smart transport-organisation app for farm stores was featured on SRF's 10vor10. We won first place in the technical evaluation by Apterus, shared with the Tibetan Chatbot team.",
  },
  {
    title: 'BärnHäckt',
    prize: '2nd Place + Audience Award',
    date: 'Aug 2025',
    skills: 'Python · Flutter (Dart) · Firestore · Google Cloud Vision',
    body: 'Co-team leader for Kirchenfeld Robotics. I set up the server, integrated the Google Cloud Vision service, and built most of the back end plus parts of the front end of our cross-platform Flutter application.',
  },
];

function Awards() {
  return (
    <section className="section section--ice" id="awards">
      <div className="section__inner">
        <Reveal>
          <p className="section__label">Awards</p>
          <h2 className="section__title">
            Built to compete. <em>And win.</em>
          </h2>
        </Reveal>
        <div className="awards">
          {AWARDS.map((award, i) => (
            <Reveal
              as="article"
              className="award"
              key={award.title}
              delay={i * 100}
            >
              <div className="award__meta">
                <span className="award__prize">{award.prize}</span>
                <span className="award__date">{award.date}</span>
              </div>
              <h3 className="award__title">{award.title}</h3>
              <p className="award__body">{award.body}</p>
              <p className="award__skills">{award.skills}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

const PROGRAMMING = [
  'Python',
  'Flutter (Dart)',
  'C++',
  'TypeScript',
  'Rust',
  'React',
  'Next.js',
  'HTML',
  'Tailwind CSS',
];

const LANGUAGES = [
  { flag: '🇩🇪', name: 'Deutsch', level: 'C2' },
  { flag: '🇬🇧', name: 'English', level: 'B1' },
  { flag: '🇫🇷', name: 'Français', level: 'B1' },
];

const HOBBIES = [
  '📄 Mathematics',
  '🎾 Tennis and running',
  '✈️ Programming',
  '♟️ Chess',
];

function Skills() {
  return (
    <section className="section" id="skills">
      <div className="section__inner">
        <Reveal>
          <p className="section__label">Skills</p>
          <h2 className="section__title">The toolbox.</h2>
        </Reveal>
        <div className="skills">
          <Reveal>
            <h3 className="skills__group-title">Programming</h3>
            <ul className="chips">
              {PROGRAMMING.map((skill) => (
                <li key={skill}>{skill}</li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={100}>
            <h3 className="skills__group-title">Languages</h3>
            <ul className="plain-list">
              {LANGUAGES.map((lang) => (
                <li key={lang.name}>
                  {lang.flag} {lang.name}{' '}
                  <span className="lvl">{lang.level}</span>
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={200}>
            <h3 className="skills__group-title">Hobbies</h3>
            <ul className="plain-list">
              {HOBBIES.map((hobby) => (
                <li key={hobby}>{hobby}</li>
              ))}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

const JOURNEY = [
  {
    date: 'Aug 2024 – Jun 2028',
    title: 'Gymnasium Kirchenfeld — High School',
    body: 'Focus on physics and applied mathematics.',
  },
  {
    date: 'Jan 2025 – today',
    title: 'Co-Founder & Co-Leader, Robotics Team',
    body: 'Founding one of the first high-school robotics teams in Switzerland means something incredible to me. We want everyone at our school to have access to the tech field — and our goals are set high.',
  },
  {
    date: 'Aug 2025',
    title: 'Starlab User Interface Conference, Berlin',
    body: 'Invited as winners to present our NASA Space Apps Challenge project — networking with space companies from across Europe and the USA.',
  },
  {
    date: 'Sep 2025',
    title: 'ANYbotics Headquarters Visit',
    body: 'Invited at the World Robot Olympiad Swiss final to visit the office of ANYbotics, a robotics company with over $150 million in funding.',
  },
];

function Journey() {
  return (
    <section className="section section--ice" id="journey">
      <div className="section__inner">
        <Reveal>
          <p className="section__label">Journey</p>
          <h2 className="section__title">Education and beyond.</h2>
        </Reveal>
        <div className="timeline">
          {JOURNEY.map((item, i) => (
            <Reveal
              as="article"
              className="timeline__item"
              key={item.title}
              delay={i * 80}
            >
              <p className="timeline__date">{item.date}</p>
              <div>
                <h3 className="timeline__title">{item.title}</h3>
                <p className="timeline__body">{item.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function Contact() {
  return (
    <section className="cta" id="contact">
      <Reveal>
        <h2 className="cta__title">Let's build something.</h2>
        <p className="cta__sub">Robotics, software, hardware — say hello.</p>
        <div className="cta__actions">
          <a
            className="btn btn--filled"
            href={LINKS.linkedin}
            target="_blank"
            rel="noreferrer"
          >
            Connect on LinkedIn
          </a>
          <a
            className="btn btn--outlined"
            href={LINKS.website}
            target="_blank"
            rel="noreferrer"
          >
            valerypiot.com
          </a>
        </div>
      </Reveal>
    </section>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div className="footer__inner">
        <ul className="footer__links">
          <li>
            <a href={LINKS.github} target="_blank" rel="noreferrer">
              GitHub
            </a>
          </li>
          <li>
            <a href={LINKS.linkedin} target="_blank" rel="noreferrer">
              LinkedIn
            </a>
          </li>
          <li>
            <a href={LINKS.huggingface} target="_blank" rel="noreferrer">
              Hugging Face
            </a>
          </li>
          <li>
            <a href={LINKS.website} target="_blank" rel="noreferrer">
              valerypiot.com
            </a>
          </li>
        </ul>
        <p className="footer__fine">
          © {new Date().getFullYear()} Valéry Piot. Bern, Switzerland.
        </p>
      </div>
    </footer>
  );
}

export default function App() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <About />
        <Awards />
        <Skills />
        <Journey />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
