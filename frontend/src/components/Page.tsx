import { useState, type ReactNode } from "react";
import { makeStyles } from "@fluentui/react-components";
import { useTranslation } from "react-i18next";
import { toolById } from "../app/tools";
import { FfmpegBanner } from "./FfmpegBanner";
import { PAGE_GUTTER, PAGE_MAX_WIDTH, PageFooterContext } from "./pageFooter";

const useStyles = makeStyles({
  root: { height: "100%", display: "flex", flexDirection: "column", minHeight: 0 },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: "auto",
    overflowX: "hidden",
    scrollbarGutter: "stable",
  },
  inner: {
    maxWidth: PAGE_MAX_WIDTH,
    margin: "0 auto",
    padding: `18px ${PAGE_GUTTER} 24px`,
    display: "flex",
    flexDirection: "column",
    gap: "14px",
    boxSizing: "border-box",
    minHeight: "100%",
  },
  footer: {
    flexShrink: 0,
    backgroundColor: "var(--ui-sidebar)",
    borderTop: "1px solid var(--ui-border)",
    ":empty": { display: "none" },
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "16px",
    flexWrap: "wrap",
  },
  title: {
    margin: 0,
    fontSize: "22px",
    fontWeight: 600,
    letterSpacing: "-0.015em",
    lineHeight: 1.25,
    color: "var(--ui-ink)",
  },
  actions: { display: "flex", gap: "8px", alignItems: "center", flexShrink: 0 },
});

interface PageProps {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}

/** A page that scrolls as a whole; tools that work on files use `Workbench`. */
export function Page({ title, actions, children }: PageProps) {
  const styles = useStyles();
  const [footer, setFooter] = useState<HTMLDivElement | null>(null);
  return (
    <PageFooterContext.Provider value={footer}>
      <div className={styles.root}>
        <div className={styles.scroll}>
          <div className={styles.inner}>
            <header className={styles.header}>
              <h1 className={styles.title}>{title}</h1>
              {actions && <div className={styles.actions}>{actions}</div>}
            </header>
            {children}
          </div>
        </div>
        <div ref={setFooter} className={styles.footer} />
      </div>
    </PageFooterContext.Provider>
  );
}

/** Page for a tool from app/tools.tsx. */
export function ToolPage({ toolId, children, ...rest }: Omit<PageProps, "title"> & { toolId: string }) {
  const { t } = useTranslation();
  return (
    <Page title={t(`tools.${toolId}.name`)} {...rest}>
      {toolById(toolId)?.needsFfmpeg && <FfmpegBanner />}
      {children}
    </Page>
  );
}
