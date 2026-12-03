const icpRecord = process.env.NEXT_PUBLIC_SITE_ICP_RECORD?.trim();
const publicSecurityRecord = process.env.NEXT_PUBLIC_SITE_PUBLIC_SECURITY_RECORD?.trim();
// Examples are for local development previews only. Never publish example
// filing numbers as if they were registrations for the deployed domain.
const showExamples = process.env.NODE_ENV !== "production" && !icpRecord && !publicSecurityRecord;

export function PortalFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <span className="footer-copyright">
          © {new Date().getFullYear()} 汉尧碳科 版权所有
          <span className="footer-copyright-en">All Rights Reserved.</span>
        </span>
        {(icpRecord || publicSecurityRecord || showExamples) && (
          <div className="footer-records" aria-label="网站备案信息">
            {icpRecord && (
              <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">
                {icpRecord}
              </a>
            )}
            {publicSecurityRecord && (
              <a href="https://www.beian.gov.cn/" target="_blank" rel="noopener noreferrer">
                {publicSecurityRecord}
              </a>
            )}
            {showExamples && (
              <>
                <a
                  className="footer-record-example"
                  href="https://beian.miit.gov.cn/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="示例 ICP 备案号，前往工信部备案查询"
                >
                  示例：冀ICP备2026000000号-1
                </a>
                <a
                  className="footer-record-example"
                  href="https://www.beian.gov.cn/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="示例公安联网备案号，前往公安联网备案查询"
                >
                  示例：冀公网安备 13010202000000号
                </a>
                <span className="footer-example-caption">仅供页面展示，非真实备案信息</span>
              </>
            )}
          </div>
        )}
      </div>
    </footer>
  );
}
