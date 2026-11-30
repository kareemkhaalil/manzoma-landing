import React, { useState, useEffect } from 'react';
import { fetchReleases, publishRelease, toggleRelease, updateReleasePolicy, type DesktopRelease } from '../../lib/apiService';
import { Loader2, Rocket, UploadCloud, RefreshCw, CheckCircle, Clock } from 'lucide-react';

export default function ReleasesManager() {
  const [releases, setReleases] = useState<DesktopRelease[]>([]);
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [savingPolicyId, setSavingPolicyId] = useState<string | null>(null);
  const busy = loading || publishing || togglingId !== null || savingPolicyId !== null;
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    version: '',
    downloadUrl: '',
    sha512: '',
    releaseNotes: '',
    isMandatory: false,
    fileSize: ''
  });

  useEffect(() => {
    loadReleases();
  }, []);

  const loadReleases = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchReleases();
      setReleases(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذّر تحميل الإصدارات.');
    } finally {
      setLoading(false);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;

    const version = formData.version.trim();
    const sha512 = formData.sha512.trim();
    const sizeInput = formData.fileSize.trim();
    const fileSize = sizeInput ? Number(sizeInput) : null;
    const downloadUrl = formData.downloadUrl.trim();
    if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) {
      setError('أدخل رقم إصدار مستقر بالصيغة 1.5.13.');
      return;
    }
    if (releases.some(release => release.version === version)) {
      setError('رقم الإصدار مسجل بالفعل. استخدم رقمًا جديدًا.');
      return;
    }
    let artifact: URL;
    try {
      artifact = new URL(downloadUrl);
    } catch {
      setError('أدخل رابط تنزيل صالحًا.');
      return;
    }
    if (artifact.protocol !== 'https:' || artifact.username || artifact.password || artifact.hash) {
      setError('أدخل رابط تنزيل مباشر يبدأ بـ HTTPS بدون بيانات دخول أو جزء مرجعي.');
      return;
    }
    if (!/^[A-Za-z0-9+/]{85}[AQgw]==$/.test(sha512)) {
      setError('انسخ قيمة SHA-512 بصيغة Base64 من ملف latest.yml.');
      return;
    }
    if (fileSize !== null && (!/^\d+$/.test(sizeInput) || fileSize < 1 || fileSize > 2_147_483_647)) {
      setError('أدخل حجم الملف بالبايت كعدد صحيح بين 1 و2147483647.');
      return;
    }
    try {
      setPublishing(true);
      setError(null);
      await publishRelease({
        version, downloadUrl, sha512, fileSize,
        releaseNotes: formData.releaseNotes.trim(),
        isMandatory: formData.isMandatory,
      });
      await loadReleases();
      setFormData({
        version: '',
        downloadUrl: '',
        sha512: '',
        releaseNotes: '',
        isMandatory: false,
        fileSize: ''
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذّر نشر الإصدار.');
    } finally {
      setPublishing(false);
    }
  };

  const handleToggle = async (id: string) => {
    if (busy) return;
    setTogglingId(id);
    setError(null);
    try {
      await toggleRelease(id);
      await loadReleases();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذّر تغيير حالة الإصدار.');
    } finally {
      setTogglingId(null);
    }
  };

  const handlePolicyChange = async (id: string, isMandatory: boolean) => {
    if (busy) return;
    setSavingPolicyId(id);
    setError(null);
    try {
      const saved = await updateReleasePolicy(id, isMandatory);
      setReleases(current => current.map(release => release.id === id ? saved : release));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذّر حفظ سياسة التحديث.');
    } finally {
      setSavingPolicyId(null);
    }
  };

  const activeRelease = releases.find(r => r.isActive);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-20">
      <div className="flex justify-between items-center bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900">إدارة التحديثات والإصدارات (OTA)</h2>
          <p className="text-slate-500 mt-2">
            إدارة إصدارات تطبيق الديسكتوب، وإرسال التحديثات التلقائية للأجهزة.
          </p>
        </div>
        <button onClick={loadReleases} disabled={busy} className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-xl transition-all font-semibold">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          تحديث البيانات
        </button>
      </div>

      {error && (
        <div role="alert" className="bg-red-50 text-red-600 p-4 rounded-xl border border-red-200 font-semibold flex items-center gap-2">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-indigo-50 border border-indigo-100 rounded-2xl overflow-hidden shadow-sm">
            <div className="bg-indigo-100/50 px-6 py-4 border-b border-indigo-100 flex items-center">
                <Rocket className="w-5 h-5 ml-2 text-indigo-600" />
                <h3 className="font-bold text-lg text-indigo-900">أحدث إصدار نشط</h3>
            </div>
            <div className="p-6">
              {activeRelease ? (
                <div className="space-y-4">
                  <div>
                    <div className="text-sm text-indigo-500 font-medium mb-1">رقم النسخة</div>
                    <div className="text-3xl font-bold font-mono text-indigo-700">v{activeRelease.version}</div>
                  </div>
                  <div>
                    <div className="text-sm text-indigo-500 font-medium mb-1">تاريخ الإصدار</div>
                    <div className="font-medium flex items-center text-indigo-900">
                      <Clock className="w-4 h-4 ml-1 opacity-70" />
                      {new Date(activeRelease.releaseDate).toLocaleString('ar-EG')}
                    </div>
                  </div>
                  <div className={`p-2 rounded-lg text-sm font-bold text-center ${activeRelease.isMandatory ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-700'}`}>
                    {activeRelease.isMandatory ? 'تحديث إجباري' : 'تحديث اختياري'}
                  </div>
                  <div className="pt-2">
                     <a href={activeRelease.downloadUrl} target="_blank" rel="noreferrer" className="block w-full text-center bg-white border border-indigo-200 text-indigo-600 hover:bg-indigo-50 font-bold py-2.5 rounded-xl transition-all">
                        تحميل الملف التنفيذي
                     </a>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-indigo-400 font-medium">
                  لا يوجد إصدار نشط حالياً
                </div>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100 flex flex-col">
              <div className="flex items-center">
                <UploadCloud className="w-5 h-5 ml-2 text-slate-700" />
                <h3 className="font-bold text-lg text-slate-900">نشر إصدار جديد</h3>
              </div>
              <p className="text-sm text-slate-500 mt-1">يظهر الإصدار للأجهزة عند فحص التحديثات.</p>
            </div>
            <div className="p-6">
              <form onSubmit={handlePublish} className="space-y-5">
                <div>
                  <label htmlFor="release-version" className="block text-sm font-bold text-slate-700 mb-1.5">رقم النسخة (مثال: 1.5.13)</label>
                  <input 
                    id="release-version"
                    type="text"
                    value={formData.version} 
                    onChange={e => setFormData({...formData, version: e.target.value})} 
                    required 
                    placeholder="1.0.0" 
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="release-download" className="block text-sm font-bold text-slate-700 mb-1.5">رابط التنزيل المباشر (.exe)</label>
                  <input 
                    id="release-download"
                    type="url"
                    value={formData.downloadUrl} 
                    onChange={e => setFormData({...formData, downloadUrl: e.target.value})} 
                    required 
                    placeholder="https://..." 
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-slate-900 text-left" dir="ltr"
                  />
                </div>
                <div>
                  <label htmlFor="release-checksum" className="block text-sm font-bold text-slate-700 mb-1.5">بصمة SHA-512 بصيغة Base64</label>
                  <input 
                    id="release-checksum"
                    type="text"
                    value={formData.sha512} 
                    onChange={e => setFormData({...formData, sha512: e.target.value})} 
                    required 
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-slate-900 font-mono text-xs text-left" dir="ltr"
                  />
                </div>
                <div>
                  <label htmlFor="release-size" className="block text-sm font-bold text-slate-700 mb-1.5">حجم الملف بالبايت (اختياري)</label>
                  <input 
                    id="release-size"
                    type="number"
                    value={formData.fileSize} 
                    onChange={e => setFormData({...formData, fileSize: e.target.value})} 
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-slate-900 text-left" dir="ltr"
                  />
                </div>
                <div>
                  <label htmlFor="release-notes" className="block text-sm font-bold text-slate-700 mb-1.5">ملاحظات التحديث</label>
                  <textarea 
                    id="release-notes"
                    value={formData.releaseNotes} 
                    onChange={e => setFormData({...formData, releaseNotes: e.target.value})} 
                    placeholder="أهم المميزات والإصلاحات..."
                    rows={4}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-slate-900 resize-none"
                  />
                </div>
                <div>
                  <label htmlFor="release-policy" className="block text-sm font-bold text-slate-700 mb-1.5">سياسة التحديث</label>
                  <select
                    id="release-policy"
                    value={formData.isMandatory ? 'mandatory' : 'optional'}
                    onChange={e => setFormData({ ...formData, isMandatory: e.target.value === 'mandatory' })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-900"
                  >
                    <option value="optional">اختياري</option>
                    <option value="mandatory">إجباري</option>
                  </select>
                  <p className="mt-2 text-xs text-slate-500">يمكن تغيير السياسة لاحقًا من سجل الإصدارات. طريقة تطبيقها تعتمد على دعم نسخة تطبيق الديسكتوب.</p>
                </div>
                <button type="submit" disabled={busy} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2">
                  {publishing ? <Loader2 className="w-5 h-5 animate-spin" /> : <Rocket className="w-5 h-5" />}
                  {publishing ? 'جاري النشر...' : 'نشر الإصدار'}
                </button>
              </form>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden min-h-[500px]">
            <div className="px-6 py-5 border-b border-slate-100">
              <h3 className="font-bold text-lg text-slate-900">سجل الإصدارات (History)</h3>
            </div>
            <div className="p-6">
              {loading ? (
                <div className="flex justify-center p-12"><Loader2 className="w-10 h-10 animate-spin text-slate-300" /></div>
              ) : (
                <div className="space-y-4">
                  {releases.length === 0 ? (
                    <div className="text-center text-slate-400 py-12 font-medium">لم يتم نشر أي إصدارات سابقة</div>
                  ) : (
                    releases.map((release) => (
                      <div key={release.id} className={`p-5 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-all ${release.isActive ? 'border-indigo-200 bg-indigo-50/50' : 'bg-slate-50 border-slate-100 hover:border-slate-200'}`}>
                        <div className="flex-1">
                          <div className="flex items-center gap-3">
                            <h3 className={`font-bold text-xl font-mono ${release.isActive ? 'text-indigo-700' : 'text-slate-700'}`}>v{release.version}</h3>
                            {release.isActive && <CheckCircle className="w-5 h-5 text-emerald-500" />}
                          </div>
                          <div className="text-sm text-slate-500 flex items-center gap-1.5 mt-2 font-medium">
                            <Clock className="w-4 h-4 opacity-70" />
                            {new Date(release.releaseDate).toLocaleString('ar-EG')}
                          </div>
                          {release.releaseNotes && (
                            <p className="text-sm mt-3 text-slate-600 line-clamp-2 bg-white/60 p-3 rounded-lg border border-slate-100/50">
                              {release.releaseNotes}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 shrink-0">
                          <label className="flex items-center gap-2 text-sm font-bold text-slate-700">
                            <span>{savingPolicyId === release.id ? 'جاري الحفظ...' : 'سياسة التحديث'}</span>
                            <select
                              aria-label={`سياسة تحديث الإصدار ${release.version}`}
                              value={release.isMandatory ? 'mandatory' : 'optional'}
                              onChange={e => handlePolicyChange(release.id, e.target.value === 'mandatory')}
                              disabled={busy}
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1"
                            >
                              <option value="optional">اختياري</option>
                              <option value="mandatory">إجباري</option>
                            </select>
                          </label>
                          <label className="flex items-center cursor-pointer">
                            <div className="relative">
                              <input 
                                type="checkbox" 
                                className="sr-only" 
                                checked={release.isActive} 
                                onChange={() => handleToggle(release.id)}
                                disabled={busy}
                              />
                              <div className={`block w-14 h-8 rounded-full transition-colors ${release.isActive ? 'bg-indigo-500' : 'bg-slate-300'}`}></div>
                              <div className={`dot absolute left-1 top-1 bg-white w-6 h-6 rounded-full transition-transform ${release.isActive ? 'transform translate-x-6' : ''}`}></div>
                            </div>
                            <span className="mr-3 text-sm font-bold text-slate-700">{togglingId === release.id ? 'جاري التغيير...' : release.isActive ? 'نشط' : 'معطل'}</span>
                          </label>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
