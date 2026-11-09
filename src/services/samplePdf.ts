import { jsPDF } from 'jspdf';

export function createDefaultSamplePdf(): Uint8Array {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // --- PAGE 1: Physics & Advanced Mechanics ---
  doc.setFillColor(248, 249, 252);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  // Header banner
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(30, 30, pageWidth - 60, 70, 8, 8, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(245, 0, 255);
  doc.text("ADARSH'S PDF STUDIO", 50, 62);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  doc.text("NEET & JEE ADVANCED PHYSICS — CLASS NOTES & PRACTICE", 50, 82);

  // Section 1: Rotational Dynamics & Center of Mass
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text("1. Fundamental Laws of Rotational Motion", 40, 135);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(51, 65, 85);
  const p1 = "A rigid body undergoing rotational motion about a fixed axis possesses angular velocity (\u03C9) and angular acceleration (\u03B1). Torque (\u03C4) is the rotational analog of force, defined as \u03C4 = r \u00D7 F. By Newton's second rotational law:";
  doc.text(doc.splitTextToSize(p1, pageWidth - 80), 40, 155);

  // Formula box
  doc.setFillColor(240, 245, 255);
  doc.setDrawColor(59, 130, 246);
  doc.setLineWidth(1.5);
  doc.roundedRect(40, 195, pageWidth - 80, 48, 6, 6, 'FD');

  doc.setFont('courier', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(30, 64, 175);
  doc.text("\u03C4_net = I \u00D7 \u03B1 = dL/dt,   where L = I\u03C9", 60, 224);

  // Key Concepts Grid
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text("Key Theorems & Results:", 40, 275);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.text("\u2022 Parallel Axis Theorem: I = I_cm + M \u00D7 d\u00B2", 50, 298);
  doc.text("\u2022 Perpendicular Axis Theorem: I_z = I_x + I_y  (Valid strictly for planar laminas)", 50, 318);
  doc.text("\u2022 Rotational Kinetic Energy: K_rot = \u00BD I\u03C9\u00B2", 50, 338);
  doc.text("\u2022 Work-Energy Theorem: W = \u222B \u03C4 d\u03B8 = \u0394K_rot", 50, 358);

  // Revision Box Example
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(16, 185, 129);
  doc.roundedRect(40, 385, pageWidth - 80, 75, 6, 6, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(5, 150, 105);
  doc.text("\u2714 REVISION CHECKPOINT: Rolling Without Slipping", 55, 408);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(6, 95, 70);
  const revText = "For a round object of radius R rolling without slipping on a horizontal surface, the velocity of the point of contact with the ground is zero (v_contact = 0). The center-of-mass velocity is v_cm = \u03C9 \u00D7 R.";
  doc.text(doc.splitTextToSize(revText, pageWidth - 110), 55, 428);

  // DPP Question Box
  doc.setFillColor(254, 242, 242);
  doc.setDrawColor(239, 68, 68);
  doc.roundedRect(40, 485, pageWidth - 80, 95, 6, 6, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(220, 38, 38);
  doc.text("\u25B6 DPP QUESTION 01 (JEE Advanced / NEET Pattern):", 55, 508);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(153, 27, 27);
  const qText = "A uniform solid cylinder of mass M and radius R is given an initial angular velocity \u03C9_0 about its axis and placed gently onto a rough horizontal floor with kinetic coefficient of friction \u03BC. Determine the time elapsed before pure rolling commences.";
  doc.text(doc.splitTextToSize(qText, pageWidth - 110), 55, 528);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(185, 28, 28);
  doc.text("Ans: t = (\u03C9_0 \u00D7 R) / (3\u03BCg)", 55, 568);

  // Footer
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text("Page 1 of 3 \u2022 Adarsh's PDF Studio \u2022 High Performance Material Design 3 Viewer", 40, pageHeight - 30);

  // --- PAGE 2: Mathematics & Calculus Studio ---
  doc.addPage();
  doc.setFillColor(248, 249, 252);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  // Header banner page 2
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(30, 30, pageWidth - 60, 50, 8, 8, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(245, 0, 255);
  doc.text("2. Integral Calculus & Differential Equations", 50, 60);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text("Standard Standard Integrals & Substitution Schemes", 40, 115);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.text("\u2022 \u222B (1 / \u221A(a\u00B2 - x\u00B2)) dx = sin\u207B\u00B9(x/a) + C", 50, 140);
  doc.text("\u2022 \u222B (1 / (a\u00B2 + x\u00B2)) dx = (1/a) tan\u207B\u00B9(x/a) + C", 50, 160);
  doc.text("\u2022 \u222B e^(ax) sin(bx) dx = [e^(ax)/(a\u00B2+b\u00B2)] [a sin(bx) - b cos(bx)] + C", 50, 180);

  // Table Example
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(40, 220, pageWidth - 80, 130, 6, 6, 'FD');

  // Table header
  doc.setFillColor(241, 245, 249);
  doc.rect(40, 220, pageWidth - 80, 28, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);
  doc.text("Function f(x)", 55, 238);
  doc.text("Derivative f'(x)", 185, 238);
  doc.text("Antiderivative \u222Bf(x)dx", 335, 238);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text("x^n (n \u2260 -1)", 55, 265);
  doc.text("n \u00D7 x^(n-1)", 185, 265);
  doc.text("(x^(n+1))/(n+1) + C", 335, 265);

  doc.text("ln|x|", 55, 290);
  doc.text("1 / x", 185, 290);
  doc.text("x ln|x| - x + C", 335, 290);

  doc.text("tan(x)", 55, 315);
  doc.text("sec\u00B2(x)", 185, 315);
  doc.text("-ln|cos(x)| + C", 335, 315);

  doc.text("e^(kx)", 55, 340);
  doc.text("k \u00D7 e^(kx)", 185, 340);
  doc.text("(1/k) e^(kx) + C", 335, 340);

  // Concept Note
  doc.setFillColor(254, 249, 195);
  doc.setDrawColor(234, 179, 8);
  doc.roundedRect(40, 380, pageWidth - 80, 70, 6, 6, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(161, 98, 7);
  doc.text("\uD83D\uDCA1 CONCEPT BOX: Leibniz Integral Rule", 55, 402);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(113, 63, 18);
  const leibniz = "d/dx [\u222B_{u(x)}^{v(x)} f(t) dt] = f(v(x)) \u00D7 v'(x) - f(u(x)) \u00D7 u'(x). Essential for questions involving differentiation under the integral sign in advanced engineering mathematics.";
  doc.text(doc.splitTextToSize(leibniz, pageWidth - 110), 55, 420);

  // Footer
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text("Page 2 of 3 \u2022 Adarsh's PDF Studio \u2022 High Performance Material Design 3 Viewer", 40, pageHeight - 30);

  // --- PAGE 3: Study Planner & Daily Targets ---
  doc.addPage();
  doc.setFillColor(248, 249, 252);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  doc.setFillColor(15, 23, 42);
  doc.roundedRect(30, 30, pageWidth - 60, 50, 8, 8, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(245, 0, 255);
  doc.text("3. Exam Prep Strategy & Daily Milestone Checklist", 50, 60);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text("Daily Target Plan (NTA Pomodoro Focus Mode):", 40, 115);

  const targets = [
    "[ ] Solve 45 Physics Mechanics problems under 60-minute time cap",
    "[ ] Revise Chemical Kinetics & Coordination Chemistry formula sheets",
    "[ ] Practice 30 Definite Integrals questions with step substitution",
    "[ ] Review error log & sticky note bookmarks from previous tests",
    "[ ] Take 1 Full-Length 3-hour computer-based mock simulation"
  ];

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  targets.forEach((t, i) => {
    doc.text(t, 50, 145 + i * 26);
  });

  // Footer
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text("Page 3 of 3 \u2022 Adarsh's PDF Studio \u2022 High Performance Material Design 3 Viewer", 40, pageHeight - 30);

  const arrayBuffer = doc.output('arraybuffer');
  return new Uint8Array(arrayBuffer);
}
