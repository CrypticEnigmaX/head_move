/**
 * Generates a clean multi-page study PDF in memory (GK, Current Affairs & Banking Awareness)
 * so users can test HeadScroll immediately without needing to hunt for a local PDF file.
 */
export function createSampleStudyPdf(): Uint8Array {
  const pages: Array<{ title: string; subtitle: string; sections: Array<{ heading: string; bullets: string[] }> }> = [
    {
      title: 'General Knowledge & Banking Awareness',
      subtitle: 'HeadScroll Sample Study Notes  |  Page 1 of 4  |  Hands-Free Reading Demo',
      sections: [
        {
          heading: '1. Reserve Bank of India (RBI) - Core Functions',
          bullets: [
            'Established on April 1, 1935 under the RBI Act, 1934; nationalized on January 1, 1949.',
            'Monetary Policy Committee (MPC) consists of 6 members: 3 from RBI and 3 nominated by Govt.',
            'Repo Rate: Rate at which RBI lends short-term funds to commercial banks against securities.',
            'Reverse Repo / SDF: Tools used by RBI to absorb excess liquidity from the banking system.',
            'CRR (Cash Reserve Ratio): Minimum % of NDTL banks must hold as cash with the RBI.',
            'SLR (Statutory Liquidity Ratio): % of NDTL maintained in liquid assets like gold or G-Secs.',
          ],
        },
        {
          heading: '2. Important Financial Regulators in India',
          bullets: [
            'SEBI (Securities and Exchange Board of India) - Capital markets & investor protection (1992).',
            'IRDAI (Insurance Regulatory and Development Authority) - Insurance sector, HQ Hyderabad.',
            'PFRDA (Pension Fund Regulatory and Development Authority) - NPS & pension schemes.',
            'NABARD - Apex development bank for agriculture and rural development (Est. 1982).',
          ],
        },
      ],
    },
    {
      title: 'Current Affairs & Economic Indicators',
      subtitle: 'HeadScroll Sample Study Notes  |  Page 2 of 4  |  Tilt head down gently to continue',
      sections: [
        {
          heading: '3. Key Macroeconomic Terms for Competitive Exams',
          bullets: [
            'GDP (Gross Domestic Product): Total market value of final goods & services produced domestically.',
            'CPI (Consumer Price Index): Primary measure used by RBI for inflation targeting (4% +/- 2%).',
            'Fiscal Deficit: Total government expenditure minus total receipts excluding borrowings.',
            'Current Account Deficit (CAD): Occurs when value of imported goods/services exceeds exports.',
            'UPI (Unified Payments Interface): Real-time instant payment system developed by NPCI.',
          ],
        },
        {
          heading: '4. Digital Public Infrastructure & Banking Tech',
          bullets: [
            'CBDC (e-Rupee): Central Bank Digital Currency issued by RBI as legal tender in digital form.',
            'NEFT: National Electronic Funds Transfer operating 24x7 in half-hourly batches.',
            'RTGS: Real Time Gross Settlement meant for high-value transactions (minimum Rs. 2 lakh).',
            'Account Aggregator (AA): Consent-based financial data sharing framework regulated by RBI.',
          ],
        },
      ],
    },
    {
      title: 'Static GK: Constitution & Governance',
      subtitle: 'HeadScroll Sample Study Notes  |  Page 3 of 4  |  Keep head still to pause scrolling',
      sections: [
        {
          heading: '5. Fundamental Rights (Part III, Articles 12-35)',
          bullets: [
            'Right to Equality (Articles 14-18): Equality before law, abolition of untouchability & titles.',
            'Right to Freedom (Articles 19-22): Speech, assembly, movement, life and personal liberty (Art. 21).',
            'Right against Exploitation (Articles 23-24): Prohibits human trafficking and child labor.',
            'Right to Freedom of Religion (Articles 25-28): Freedom of conscience and religious practice.',
            'Right to Constitutional Remedies (Article 32): Dr. Ambedkar called it the heart & soul.',
          ],
        },
        {
          heading: '6. Constitutional Bodies at a Glance',
          bullets: [
            'Election Commission of India (Article 324) - Conducts Parliamentary, State & Presidential polls.',
            'CAG (Article 148) - Audits receipts and expenditure of Union and State governments.',
            'Finance Commission (Article 280) - Recommends tax devolution between Centre and States.',
            'UPSC (Article 315) - Central recruiting agency for All India and Central Services.',
          ],
        },
      ],
    },
    {
      title: 'Quick Revision & Study Tips',
      subtitle: 'HeadScroll Sample Study Notes  |  Page 4 of 4  |  Tilt head up slightly to scroll back',
      sections: [
        {
          heading: '7. International Organizations & Headquarters',
          bullets: [
            'IMF & World Bank: Washington, D.C., USA (Bretton Woods Twins, established 1944).',
            'WTO (World Trade Organization) & WHO: Geneva, Switzerland.',
            'ADB (Asian Development Bank): Mandaluyong, Metro Manila, Philippines.',
            'NDB (New Development Bank / BRICS Bank): Shanghai, China.',
            'AIIB (Asian Infrastructure Investment Bank): Beijing, China.',
          ],
        },
        {
          heading: '8. Using HeadScroll Effectively',
          bullets: [
            'Sit comfortably in your natural posture and press C (or click Calibrate) once.',
            'Tilt your head slightly downward to read further down the page hands-free.',
            'Return your head to neutral to stop immediately at any paragraph.',
            'Press Space anytime to pause/resume tracking, or F for distraction-free fullscreen.',
          ],
        },
      ],
    },
  ];

  const escapePdfText = (text: string) =>
    text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

  // Build PDF objects:
  // 1: Catalog, 2: Pages, 3: Font Regular, 4: Font Bold, then pairs of (Page, Content)
  const objects: string[] = [];
  const pageObjectIds: number[] = [];

  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  // Placeholder for 2 0 obj (Pages)
  objects.push('');
  objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n');
  objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n');

  let nextId = 5;
  for (const page of pages) {
    const pageId = nextId++;
    const contentId = nextId++;
    pageObjectIds.push(pageId);

    const streamLines: string[] = [];
    // Top accent bar
    streamLines.push('0.11 0.38 0.92 rg');
    streamLines.push('0 772 612 20 re f');

    // Title
    streamLines.push('BT');
    streamLines.push('/F2 20 Tf');
    streamLines.push('0.08 0.11 0.16 rg');
    streamLines.push(`54 725 Td (${escapePdfText(page.title)}) Tj`);
    streamLines.push('ET');

    // Subtitle
    streamLines.push('BT');
    streamLines.push('/F1 10 Tf');
    streamLines.push('0.40 0.45 0.52 rg');
    streamLines.push(`54 705 Td (${escapePdfText(page.subtitle)}) Tj`);
    streamLines.push('ET');

    // Divider line
    streamLines.push('0.85 0.88 0.92 RG 1 w 54 692 m 558 692 l S');

    let y = 660;
    for (const section of page.sections) {
      streamLines.push('BT');
      streamLines.push('/F2 13 Tf');
      streamLines.push('0.11 0.30 0.72 rg');
      streamLines.push(`54 ${y} Td (${escapePdfText(section.heading)}) Tj`);
      streamLines.push('ET');
      y -= 26;

      for (const bullet of section.bullets) {
        // Wrap bullet text roughly at 82 chars
        const words = bullet.split(' ');
        const lines: string[] = [];
        let current = '';
        for (const w of words) {
          if ((current + ' ' + w).trim().length > 82) {
            lines.push(current.trim());
            current = w;
          } else {
            current = (current + ' ' + w).trim();
          }
        }
        if (current) lines.push(current);

        lines.forEach((line, idx) => {
          const prefix = idx === 0 ? '- ' : '  ';
          streamLines.push('BT');
          streamLines.push('/F1 11 Tf');
          streamLines.push('0.15 0.18 0.24 rg');
          streamLines.push(`62 ${y} Td (${escapePdfText(prefix + line)}) Tj`);
          streamLines.push('ET');
          y -= 17;
        });
        y -= 6;
      }
      y -= 14;
    }

    const streamContent = streamLines.join('\n');
    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentId} 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`
    );
  }

  objects[1] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjectIds.length} >>\nendobj\n`;

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  const encoder = new TextEncoder();
  return encoder.encode(pdf);
}
