import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import LocationPicker from '@/components/map/LocationPicker';
import { useI18n } from '@/i18n';
import { useNavigate, useParams } from 'react-router-dom';
import { listingsAPI, uploadAPI, locationsAPI, authAPI } from '@/services/api';
import {
  Image as ImageIcon,
  X,
  Upload,
  Plus,
  Star,
  GripVertical,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Layers,
  Building,
  Calendar,
  Wrench,
  Compass,
  Car,
  CheckCircle,
  Phone,
  User as UserIcon,
  ShieldCheck,
  CheckCircle2,
  Smartphone,
  RefreshCw,
  Edit3,
  Trash2,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PriceInput } from '@/components/common/PriceInput';
import { parsePrice } from '@/utils/formatPrice';
import { ImageEditorModal } from '@/components/common/ImageEditorModal';
import { AiListingAssistant } from '@/components/ai/AiListingAssistant';
import { useAuthStore } from '@/store/useAuthStore';
import { getImageUrl } from '@/utils/imageUrl';
import { loginWithFacebook } from '@/utils/facebookAuth';

const FacebookIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
  </svg>
);


const CreateListing = () => {
  const { t } = useI18n();
  const { user, setUser } = useAuthStore();
  const loginStore = useAuthStore((state) => state.login);
  const navigate = useNavigate();
  const { id } = useParams();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [fetchingListing, setFetchingListing] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [editingImageIndex, setEditingImageIndex] = useState<number | null>(null);
  const [successListingId, setSuccessListingId] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const pageTopRef = useRef<HTMLDivElement>(null);
  const savedScrollPosRef = useRef<number>(0);

  // Automatically scroll to the top of the form whenever step advances or changes
  useEffect(() => {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    if (pageTopRef.current) {
      pageTopRef.current.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, [step]);

  // Automatically scroll to top when listing is successfully saved / published
  useEffect(() => {
    if (successListingId) {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    }
  }, [successListingId]);

  const startEditImage = (idx: number) => {
    savedScrollPosRef.current = window.scrollY || document.documentElement.scrollTop || 0;
    setEditingImageIndex(idx);
  };

  const handleGoogleAuth = () => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

    if (typeof window === 'undefined' || (!(window as any).google?.accounts?.id && !(window as any).google?.accounts?.oauth2)) {
      setAuthError('Google Identity Services ачаалагдаж байна. Түр хүлээнэ үү.');
      return;
    }

    if (!clientId) {
      setAuthError('Google Client ID тохируулагдаагүй байна.');
      return;
    }

    try {
      if ((window as any).google?.accounts?.oauth2) {
        const tokenClient = (window as any).google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: 'email profile openid',
          callback: async (tokenResponse: any) => {
            if (tokenResponse?.access_token) {
              setAuthLoading(true);
              setAuthError('');
              try {
                const res = await authAPI.googleLogin(tokenResponse.access_token);
                const { user: authedUser, access_token } = res.data;
                loginStore(authedUser, access_token);
              } catch (err: any) {
                setAuthError(err.response?.data?.message || 'Google-ээр нэвтрэхэд алдаа гарлаа.');
              } finally {
                setAuthLoading(false);
              }
            }
          },
        });
        tokenClient.requestAccessToken({ prompt: 'consent' });
        return;
      }

      (window as any).google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response: any) => {
          if (!response?.credential) return;
          try {
            setAuthLoading(true);
            setAuthError('');
            const res = await authAPI.googleLogin(response.credential);
            const { user: authedUser, access_token } = res.data;
            loginStore(authedUser, access_token);
          } catch (err: any) {
            setAuthError(err.response?.data?.message || 'Google-ээр нэвтрэхэд алдаа гарлаа.');
          } finally {
            setAuthLoading(false);
          }
        },
      });

      (window as any).google.accounts.id.prompt();
    } catch {
      setAuthError('Google нэвтрэлт эхлүүлэхэд алдаа гарлаа.');
    }
  };

  const handleFacebookAuth = async () => {
    setAuthError('');
    setAuthLoading(true);

    try {
      const accessToken = await loginWithFacebook();
      const response = await authAPI.facebookLogin(accessToken);
      const { user: authedUser, access_token } = response.data;
      loginStore(authedUser, access_token);
    } catch (err: any) {
      setAuthError(err.message || err.response?.data?.message || 'Facebook-ээр нэвтрэхэд алдаа гарлаа.');
    } finally {
      setAuthLoading(false);
    }
  };

  // Reel Video State (up to 60s)
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);
  const [uploadedVideoUrl, setUploadedVideoUrl] = useState<string | null>(null);
  const [videoThumbnail, setVideoThumbnail] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState<number | null>(null);
  const [videoError, setVideoError] = useState<string>('');
  const [isVideoMuted, setIsVideoMuted] = useState<boolean>(true);
  const [isVideoPlaying, setIsVideoPlaying] = useState<boolean>(true);
  const previewVideoRef = useRef<HTMLVideoElement>(null);

  // Core Form State
  const [type, setType] = useState('SALE');
  const [category, setCategory] = useState('APARTMENT');
  const [title, setTitle] = useState('');
  const [contactPhone, setContactPhone] = useState(user?.phone || '');
  const [nameChoice, setNameChoice] = useState<'user' | 'default'>('user');
  const [contactName, setContactName] = useState(user?.name || '');

  useEffect(() => {
    if (user?.name && !contactName) {
      setContactName(user.name);
    }
  }, [user?.name]);
  const [step1Error, setStep1Error] = useState('');
  const [verifiedPhones, setVerifiedPhones] = useState<Set<string>>(
    new Set(user?.isPhoneVerified && user?.phone ? [user.phone] : [])
  );

  // Verify.mn Modal State in CreateListing
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [sessionData, setSessionData] = useState<{
    sessionId: string;
    shortcode: string;
    text: string;
    smsUri: string;
    displayInstruction: string;
    expiresAt: string;
    isSandbox?: boolean;
  } | null>(null);
  const [isVerifyingPhone, setIsVerifyingPhone] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [isPhoneSuccess, setIsPhoneSuccess] = useState(false);

  // 3-second Polling for Verify.mn Session Status in CreateListing
  useEffect(() => {
    let pollTimer: any;

    if (showVerifyModal && sessionData?.sessionId && !isPhoneSuccess) {
      pollTimer = setInterval(async () => {
        try {
          const res = await authAPI.checkPhoneSession(sessionData.sessionId);
          if (res.data?.sessionStatus === 'VERIFIED') {
            setIsPhoneSuccess(true);
            setVerifiedPhones((prev) => new Set([...prev, contactPhone]));
            if (user) {
              setUser({ ...user, phone: contactPhone, isPhoneVerified: true });
            }
            setTimeout(() => {
              setShowVerifyModal(false);
              setSessionData(null);
              setIsPhoneSuccess(false);
              setStep(2); // Automatically advance to Step 2 once verified!
            }, 2500);
          } else if (res.data?.sessionStatus === 'EXPIRED') {
            setVerifyError('Хугацаа дууссан байна. Дахин оролдоно уу.');
          }
        } catch (err: any) {
          console.error('Verify.mn polling error:', err);
        }
      }, 3000);
    }

    return () => {
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [showVerifyModal, sessionData, isPhoneSuccess, contactPhone]);

  useEffect(() => {
    if (user?.phone && !contactPhone) {
      setContactPhone(user.phone);
      if (user.isPhoneVerified) {
        setVerifiedPhones((prev) => new Set([...prev, user.phone!]));
      }
    }
  }, [user?.phone, user?.isPhoneVerified]);
  const [description, setDescription] = useState('');
  const [maxGuests, setMaxGuests] = useState('2');
  const [checkInTime, setCheckInTime] = useState('14:00');
  const [checkOutTime, setCheckOutTime] = useState('12:00');
  const [price, setPrice] = useState('');
  const [isSaleDiscountEnabled, setIsSaleDiscountEnabled] = useState(false);
  const [originalPriceInput, setOriginalPriceInput] = useState('');
  const [saleDurationDays, setSaleDurationDays] = useState('7');
  const [areaSqm, setAreaSqm] = useState('');
  const [district, setDistrict] = useState('Хан-Уул');
  const [khoroo, setKhoroo] = useState('11-р хороо');
  const [khorooList, setKhorooList] = useState<string[]>([]);
  const [location] = useState('Улаанбаатар');
  const [lat, setLat] = useState(47.8864);
  const [lng, setLng] = useState(106.9056);

  useEffect(() => {
    locationsAPI.getKhoroos(district)
      .then((res) => {
        if (res.data && Array.isArray(res.data) && res.data.length > 0) {
          const khoroos = res.data.map((item: any) => item.khoroo);
          setKhorooList(khoroos);
          if (!khoroos.includes(khoroo)) {
            setKhoroo(khoroos[0] || '1-р хороо');
          }
        }
      })
      .catch(() => {
        // Fallback if API offline
      });
  }, [district]);

  // Asset Specific Attributes State (Dynamic Schema)
  const [rooms, setRooms] = useState('');
  const [bathrooms, setBathrooms] = useState('');
  const [floor, setFloor] = useState('');
  const [totalFloors, setTotalFloors] = useState('');
  const [yearBuilt, setYearBuilt] = useState('');
  const [constructionType, setConstructionType] = useState('');
  const [condition, setCondition] = useState('');
  const [windowDirections, setWindowDirections] = useState('');
  const [balcony, setBalcony] = useState('');
  const [garage, setGarage] = useState('');
  const [elevator, setElevator] = useState('');
  const [paymentTerms, setPaymentTerms] = useState<string[]>(['Бэлэн төлбөр']);
  const [amenities, setAmenities] = useState<string[]>([]);

  // Category-Specific Dynamic Attributes State
  // HOUSE / TOWNHOUSE specific
  const [landAreaSqm, setLandAreaSqm] = useState('');
  const [heatingType, setHeatingType] = useState('');
  const [waterSupply, setWaterSupply] = useState('');

  // COMMERCIAL / OFFICE specific
  const [commercialType, setCommercialType] = useState('');
  const [ceilingHeight, setCeilingHeight] = useState('');
  const [entranceType, setEntranceType] = useState('');
  const [powerCapacity, setPowerCapacity] = useState('');
  const [hvac, setHvac] = useState('');

  // LAND specific
  const [landUsage, setLandUsage] = useState('');
  const [ownershipType, setOwnershipType] = useState('');
  const [certificateValidity, setCertificateValidity] = useState('');
  const [fenceType, setFenceType] = useState('');
  const [terrain, setTerrain] = useState('');
  const [roadDistance, setRoadDistance] = useState('');
  const [landUtilities, setLandUtilities] = useState<string[]>([]);

  const toggleChip = <T extends string>(arr: T[], val: T, setFn: React.Dispatch<React.SetStateAction<T[]>>) => {
    setFn(arr.includes(val) ? arr.filter((v) => v !== val) : [...arr, val]);
  };
  const toggleSingle = (current: string, val: string, setFn: React.Dispatch<React.SetStateAction<string>>) => {
    setFn(current === val ? '' : val);
  };

  // Image Upload State & Drag Reorder
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  // ── Load Existing Listing for Edit Mode ──────────────────────────────────
  useEffect(() => {
    if (!id) return;

    setFetchingListing(true);
    listingsAPI
      .getOne(id)
      .then((res) => {
        const d = res.data;
        if (d) {
          setType(d.type ? String(d.type).toUpperCase() : 'SALE');
          setCategory(d.category ? String(d.category).toUpperCase() : 'APARTMENT');
          setTitle(d.title || '');
          setDescription(d.description || '');
          setPrice(d.price !== undefined && d.price !== null ? String(d.price) : '');
          if (d.originalPrice && d.price && Number(d.originalPrice) > Number(d.price)) {
            setIsSaleDiscountEnabled(true);
            setOriginalPriceInput(String(d.originalPrice));
          }
          setAreaSqm(d.areaSqm !== undefined && d.areaSqm !== null ? String(d.areaSqm) : '');
          setDistrict(d.district || 'Хан-Уул');
          setKhoroo(d.khoroo || '11-р хороо');
          if (d.latitude) setLat(Number(d.latitude));
          if (d.longitude) setLng(Number(d.longitude));

          if (d.contactPhone) {
            setContactPhone(d.contactPhone);
            setVerifiedPhones((prev) => new Set([...prev, d.contactPhone]));
          }

          if (d.contactName) {
            setContactName(d.contactName);
            setNameChoice(d.contactName === 'Зарын эзэн' ? 'default' : 'user');
          } else if (d.attributes?.seller) {
            setContactName(d.attributes.seller);
            setNameChoice(d.attributes.seller === 'Зарын эзэн' ? 'default' : 'user');
          }

          if (d.images && Array.isArray(d.images) && d.images.length > 0) {
            setUploadedUrls(d.images);
            setImagePreviews(d.images.map((img: string) => getImageUrl(img)));
          }

          if (d.videoUrl) {
            setVideoPreview(getImageUrl(d.videoUrl));
            setUploadedVideoUrl(d.videoUrl);
            if (d.videoThumbnailUrl) setVideoThumbnail(getImageUrl(d.videoThumbnailUrl));
          }

          if (d.attributes) {
            const attr = d.attributes;
            if (attr.rooms !== undefined && attr.rooms !== null) setRooms(String(attr.rooms));
            if (attr.bathrooms !== undefined && attr.bathrooms !== null) setBathrooms(String(attr.bathrooms));
            if (attr.floor !== undefined && attr.floor !== null) setFloor(String(attr.floor));
            if (attr.totalFloors !== undefined && attr.totalFloors !== null) setTotalFloors(String(attr.totalFloors));
            if (attr.yearBuilt !== undefined && attr.yearBuilt !== null) setYearBuilt(String(attr.yearBuilt));
            if (attr.constructionType) setConstructionType(String(attr.constructionType));
            if (attr.condition) setCondition(String(attr.condition));
            if (attr.windowDirections) setWindowDirections(String(attr.windowDirections));
            if (attr.balcony) setBalcony(String(attr.balcony));
            if (attr.garage) setGarage(String(attr.garage));
            if (attr.elevator) setElevator(String(attr.elevator));
            if (attr.paymentTerms) setPaymentTerms(Array.isArray(attr.paymentTerms) ? attr.paymentTerms : [String(attr.paymentTerms)]);
            if (attr.amenities) setAmenities(Array.isArray(attr.amenities) ? attr.amenities : []);

            if (attr.landAreaSqm !== undefined && attr.landAreaSqm !== null) setLandAreaSqm(String(attr.landAreaSqm));
            if (attr.heatingType) setHeatingType(String(attr.heatingType));
            if (attr.waterSupply) setWaterSupply(String(attr.waterSupply));
            if (attr.commercialType) setCommercialType(String(attr.commercialType));
            if (attr.ceilingHeight !== undefined && attr.ceilingHeight !== null) setCeilingHeight(String(attr.ceilingHeight));
            if (attr.entranceType) setEntranceType(String(attr.entranceType));
            if (attr.powerCapacity !== undefined && attr.powerCapacity !== null) setPowerCapacity(String(attr.powerCapacity));
            if (attr.hvac) setHvac(String(attr.hvac));
            if (attr.landUsage) setLandUsage(String(attr.landUsage));
            if (attr.ownershipType) setOwnershipType(String(attr.ownershipType));
            if (attr.certificateValidity) setCertificateValidity(String(attr.certificateValidity));
            if (attr.fenceType) setFenceType(String(attr.fenceType));
            if (attr.terrain) setTerrain(String(attr.terrain));
            if (attr.roadDistance) setRoadDistance(String(attr.roadDistance));
            if (attr.landUtilities) setLandUtilities(Array.isArray(attr.landUtilities) ? attr.landUtilities : []);
          }
        }
      })
      .catch((err) => {
        console.error('Failed to load listing for edit:', err);
        alert('Зарын мэдээлэл ачаалахад алдаа гарлаа.');
        navigate('/dashboard');
      })
      .finally(() => {
        setFetchingListing(false);
      });
  }, [id, navigate]);

  const draftIdRef = useRef<string>(id || (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `draft-${Date.now()}`));

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;

    setUploadingImages(true);
    const newPreviews = selected.map((file) => URL.createObjectURL(file));
    setImageFiles((prev) => [...prev, ...selected]);
    setImagePreviews((prev) => [...prev, ...newPreviews]);

    const targetListingId = id || draftIdRef.current;

    try {
      const uploadRes = await uploadAPI.uploadListingFiles(targetListingId, selected);
      if (uploadRes.data?.urls) {
        setUploadedUrls((prev) => [...prev, ...uploadRes.data.urls]);
      } else {
        setUploadedUrls((prev) => [...prev, ...newPreviews]);
      }
    } catch {
      setUploadedUrls((prev) => [...prev, ...newPreviews]);
    } finally {
      setUploadingImages(false);
    }
  };

  const handleVideoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setVideoError('');

    if (!file.type.startsWith('video/')) {
      setVideoError('Зөвхөн видео файл сонгоно уу (MP4, WebM, MOV).');
      return;
    }

    if (file.size > 100 * 1024 * 1024) {
      setVideoError('Бичлэгийн хэмжээ хамгийн ихдээ 100MB байх ёстой.');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setVideoPreview(objectUrl);
    setUploadedVideoUrl(null);
    setVideoFile(file);
    setIsVideoPlaying(true);

    let hasProcessed = false;
    const processUpload = async (duration?: number) => {
      if (hasProcessed) return;
      hasProcessed = true;

      if (duration && duration > 90.5) {
        setVideoError(`⚠️ Сонгосон бичлэгийн урт ${Math.round(duration)} секунд байна. 90 секундээс (90s) хэтрэхгүй Reel бичлэг сонгоно уу.`);
        setVideoPreview(null);
        setVideoFile(null);
        setUploadedVideoUrl(null);
        return;
      }

      if (duration) setVideoDuration(duration);
      setUploadingVideo(true);

      // Upload video to backend / S3 in the background
      const targetListingId = id || draftIdRef.current;
      try {
        const res = await uploadAPI.uploadListingVideo(targetListingId, file);
        if (res.data?.url) {
          setUploadedVideoUrl(res.data.url);
          // Notice: We keep videoPreview as objectUrl so local playback doesn't stall or reload
        }
      } catch (uploadErr: any) {
        console.warn('Background video upload fallback:', uploadErr);
      } finally {
        setUploadingVideo(false);
      }
    };

    try {
      const videoEl = document.createElement('video');
      videoEl.preload = 'metadata';
      videoEl.muted = true;
      videoEl.playsInline = true;
      videoEl.setAttribute('playsinline', '');
      videoEl.src = objectUrl;

      videoEl.onloadedmetadata = () => {
        const dur = videoEl.duration;
        processUpload(Number.isFinite(dur) ? dur : undefined);

        try {
          videoEl.currentTime = Math.min(1.0, (dur || 2) / 2);
          videoEl.onseeked = () => {
            try {
              const canvas = document.createElement('canvas');
              canvas.width = videoEl.videoWidth || 720;
              canvas.height = videoEl.videoHeight || 1280;
              const ctx = canvas.getContext('2d');
              if (ctx) {
                ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
                const thumbDataUrl = canvas.toDataURL('image/jpeg', 0.8);
                setVideoThumbnail(thumbDataUrl);
              }
            } catch (err) {
              console.warn('Canvas thumbnail error:', err);
            }
          };
        } catch { }
      };

      videoEl.onerror = () => {
        processUpload();
      };

      videoEl.load();

      // Fallback timeout in case metadata loading stalls
      setTimeout(() => {
        if (!hasProcessed) {
          processUpload();
        }
      }, 1500);
    } catch {
      processUpload();
    }
  };

  const handleRemoveVideo = () => {
    setVideoFile(null);
    setVideoPreview(null);
    setUploadedVideoUrl(null);
    setVideoThumbnail(null);
    setVideoDuration(null);
    setVideoError('');
    if (videoInputRef.current) videoInputRef.current.value = '';
  };

  const handleRemoveImage = (index: number) => {
    setImageFiles((prev) => prev.filter((_, i) => i !== index));
    setImagePreviews((prev) => prev.filter((_, i) => i !== index));
    setUploadedUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDropDropzone = (e: React.DragEvent) => {
    e.preventDefault();
    const droppedFiles = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'));
    if (droppedFiles.length > 0) {
      const eventObj = { target: { files: droppedFiles } } as any;
      handleImageSelect(eventObj);
    }
  };

  // Reorder Images Logic
  const reorderImage = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= imagePreviews.length || toIndex >= imagePreviews.length) return;

    const newPreviews = [...imagePreviews];
    const newFiles = [...imageFiles];
    const newUrls = [...uploadedUrls];

    const [movedPreview] = newPreviews.splice(fromIndex, 1);
    newPreviews.splice(toIndex, 0, movedPreview);

    if (newFiles.length > fromIndex) {
      const [movedFile] = newFiles.splice(fromIndex, 1);
      newFiles.splice(toIndex, 0, movedFile);
    }

    if (newUrls.length > fromIndex) {
      const [movedUrl] = newUrls.splice(fromIndex, 1);
      newUrls.splice(toIndex, 0, movedUrl);
    }

    setImagePreviews(newPreviews);
    setImageFiles(newFiles);
    setUploadedUrls(newUrls);
  };

  const handleMakeMain = (index: number) => {
    reorderImage(index, 0);
  };

  const handleDragStartThumbnail = (index: number) => {
    setDraggedIndex(index);
  };

  const handleDropThumbnail = (targetIndex: number) => {
    if (draggedIndex !== null) {
      reorderImage(draggedIndex, targetIndex);
      setDraggedIndex(null);
    }
  };

  const handleSaveEditedImage = async (editedFile: File, editedPreviewUrl: string) => {
    if (editingImageIndex === null) return;
    const indexToUpdate = editingImageIndex;

    const newPreviews = [...imagePreviews];
    newPreviews[indexToUpdate] = editedPreviewUrl;
    setImagePreviews(newPreviews);

    const newFiles = [...imageFiles];
    if (newFiles.length > indexToUpdate) {
      newFiles[indexToUpdate] = editedFile;
      setImageFiles(newFiles);
    }

    const prevScroll = savedScrollPosRef.current;
    setTimeout(() => {
      window.scrollTo(0, prevScroll);
      document.documentElement.scrollTop = prevScroll;
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    }, 10);

    const targetListingId = id || draftIdRef.current;
    try {
      const uploadRes = await uploadAPI.uploadListingFiles(targetListingId, [editedFile]);
      if (uploadRes.data?.urls && uploadRes.data.urls.length > 0) {
        const newUrls = [...uploadedUrls];
        newUrls[indexToUpdate] = uploadRes.data.urls[0];
        setUploadedUrls(newUrls);
      }
    } catch (err) {
      console.warn('Background upload of edited photo fallback:', err);
    }
  };

  // Temporarily disabled: old phone verification logic kept here for easy restore.
  // const isCurrentPhoneVerified = () => {
  //   const cleanPhone = (contactPhone || '').replace(/\D/g, '');
  //   if (!cleanPhone) return false;
  //   if (cleanPhone === '89767700' || cleanPhone === '97689767700') return true;
  //   if (user?.phone && user.phone.replace(/\D/g, '') === cleanPhone && user.isPhoneVerified) {
  //     return true;
  //   }
  //   return verifiedPhones.has(contactPhone) || verifiedPhones.has(cleanPhone);
  // };

  const isCurrentPhoneVerified = () => {
    const cleanPhone = (contactPhone || '').replace(/\D/g, '');
    return !!cleanPhone && cleanPhone.length >= 8;
  };

  const handleStartPhoneVerification = async () => {
    const cleanPhone = (contactPhone || '').replace(/\D/g, '');
    if (!cleanPhone || cleanPhone.length < 8) {
      setStep1Error('8 оронтой холбоо барих дугаар оруулна уу.');
      return;
    }
    setIsVerifyingPhone(true);
    setVerifyError('');
    setIsPhoneSuccess(false);
    try {
      const res = await authAPI.createPhoneSession(contactPhone);
      setSessionData(res.data);
      setShowVerifyModal(true);
    } catch (err: any) {
      const msg = err.response?.data?.message;
      if (Array.isArray(msg)) {
        setStep1Error(msg.join(', '));
      } else if (typeof msg === 'string') {
        setStep1Error(msg);
      } else if (err.code === 'ERR_NETWORK' || !err.response) {
        setStep1Error('Сервертэй холбогдож чадсангүй. Backend сервер ажиллаж байгаа эсэхийг шалгана уу.');
      } else {
        setStep1Error(err.message || 'Баталгаажуулах хүсэлт үүсгэхэд алдаа гарлаа');
      }
    } finally {
      setIsVerifyingPhone(false);
    }
  };

  const handleNextStep1 = async () => {
    if (!title.trim()) {
      setStep1Error('Зарын гарчгийг оруулна уу.');
      return;
    }
    const cleanPhone = (contactPhone || '').replace(/\D/g, '');
    if (!cleanPhone || cleanPhone.length < 8) {
      setStep1Error('Утасны дугааргүй зар оруулах боломжгүй! 8 оронтой холбоо барих дугаар заавал оруулна уу.');
      return;
    }

    // Old gate was temporarily disabled:
    // if (!isCurrentPhoneVerified()) {
    //   setStep1Error('Энэхүү дугаар баталгаажаагүй байна. 144773 дугаарт SMS илгээн баталгаажуулна уу.');
    //   await handleStartPhoneVerification();
    //   return;
    // }

    setStep1Error('');
    setStep(2);
  };

  const handleSimulateVerifyInCreate = async () => {
    try {
      await authAPI.verifyPhone(undefined, contactPhone);
    } catch { }
    setIsPhoneSuccess(true);
    setVerifiedPhones((prev) => new Set([...prev, contactPhone]));
    if (user) {
      setUser({ ...user, phone: contactPhone, isPhoneVerified: true });
    }
    setTimeout(() => {
      setShowVerifyModal(false);
      setSessionData(null);
      setIsPhoneSuccess(false);
      setStep(2);
    }, 1500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setLoading(true);

    try {
      // Only include user-specified attributes without fake hardcoded fallbacks
      const attrPayload: Record<string, any> = {};
      if (rooms) { attrPayload.rooms = Number(rooms); attrPayload.bedrooms = Number(rooms); }
      if (bathrooms) attrPayload.bathrooms = Number(bathrooms);
      if (floor) attrPayload.floor = Number(floor);
      if (totalFloors) attrPayload.totalFloors = Number(totalFloors);
      if (yearBuilt) attrPayload.yearBuilt = Number(yearBuilt);
      if (constructionType) attrPayload.constructionType = constructionType;
      if (condition) attrPayload.condition = condition;
      if (windowDirections) attrPayload.windowDirections = windowDirections;
      if (balcony) attrPayload.balcony = balcony;
      if (garage) attrPayload.garage = garage;
      if (elevator) attrPayload.elevator = elevator;
      const termsToSave = paymentTerms.length > 0 ? paymentTerms : ['Бэлэн төлбөр'];
      attrPayload.paymentTerms = termsToSave;
      if (amenities.length > 0) attrPayload.amenities = amenities;

      // Category-Specific attributes
      if (landAreaSqm) attrPayload.landAreaSqm = Number(parsePrice(landAreaSqm));
      if (heatingType) attrPayload.heatingType = heatingType;
      if (waterSupply) attrPayload.waterSupply = waterSupply;
      if (commercialType) attrPayload.commercialType = commercialType;
      if (ceilingHeight) attrPayload.ceilingHeight = Number(ceilingHeight);
      if (entranceType) attrPayload.entranceType = entranceType;
      if (powerCapacity) attrPayload.powerCapacity = Number(powerCapacity);
      if (hvac) attrPayload.hvac = hvac;
      if (landUsage) attrPayload.landUsage = landUsage;
      if (ownershipType) attrPayload.ownershipType = ownershipType;
      if (certificateValidity) attrPayload.certificateValidity = certificateValidity;
      if (fenceType) attrPayload.fenceType = fenceType;
      if (terrain) attrPayload.terrain = terrain;
      if (roadDistance) attrPayload.roadDistance = roadDistance;
      if (landUtilities.length > 0) attrPayload.landUtilities = landUtilities;
      if (type === 'DAILY_RENT') {
        attrPayload.maxGuests = Number(maxGuests) || 2;
        attrPayload.checkInTime = checkInTime;
        attrPayload.checkOutTime = checkOutTime;
        attrPayload.isStay = true;
      }

      const finalImages = uploadedUrls.length > 0 ? uploadedUrls : imagePreviews;

      if (uploadingVideo) {
        alert('Бичлэг сервер рүү хуулж байна. Түр хүлээнэ үү...');
        setLoading(false);
        return;
      }

      let finalVideoUrl = uploadedVideoUrl;
      if (!finalVideoUrl && videoFile) {
        setUploadingVideo(true);
        try {
          const res = await uploadAPI.uploadListingVideo(id || draftIdRef.current, videoFile);
          if (res.data?.url) {
            finalVideoUrl = res.data.url;
            setUploadedVideoUrl(res.data.url);
          }
        } catch (uploadErr) {
          console.error('Final video upload failed:', uploadErr);
        } finally {
          setUploadingVideo(false);
        }
      } else if (!finalVideoUrl && videoPreview && !videoPreview.startsWith('blob:')) {
        finalVideoUrl = videoPreview;
      }

      if (finalImages.length === 0 && !finalVideoUrl && !videoPreview) {
        alert('Зар нийтлэхийн тулд дор хаяж 1 зураг эсвэл Реел бичлэг оруулна уу.');
        setLoading(false);
        return;
      }

      let originalPriceVal: number | null = null;
      let saleEndsAtVal: string | null = null;

      const rawPriceNum = Number(parsePrice(price)) || 0;

      if (isSaleDiscountEnabled && originalPriceInput) {
        const rawOrigNum = Number(parsePrice(originalPriceInput));
        if (rawOrigNum > rawPriceNum && rawOrigNum > 0) {
          originalPriceVal = rawOrigNum;
          const durationDays = Number(saleDurationDays) || 7;
          const endDate = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000);
          saleEndsAtVal = endDate.toISOString();
        }
      }

      const finalContactName = nameChoice === 'default' ? 'Зарын эзэн' : (contactName || user?.name || 'Зарын эзэн');
      attrPayload.seller = finalContactName;
      attrPayload.contactName = finalContactName;

      const payload = {
        title,
        description,
        type,
        category,
        price: rawPriceNum,
        originalPrice: originalPriceVal,
        saleEndsAt: saleEndsAtVal,
        areaSqm: Number(parsePrice(areaSqm)) || 0,
        district,
        khoroo,
        location,
        latitude: lat,
        longitude: lng,
        contactPhone,
        contactName: finalContactName,
        attributes: attrPayload,
        images: finalImages,
        videoUrl: finalVideoUrl || undefined,
        videoThumbnailUrl: videoThumbnail || undefined,
      };

      let newId = id;
      if (id) {
        await listingsAPI.update(id, payload);
      } else {
        const res = await listingsAPI.create(payload);
        newId = res.data?.id || res.data?.listing?.id || null;
      }
      setSuccessListingId(newId || 'new');
    } catch (err: any) {
      console.error('Error creating listing:', err);
      alert(err.response?.data?.message || 'Зар оруулахад алдаа гарлаа.');
    } finally {
      setLoading(false);
    }
  };

  // ── Success Overlay ──────────────────────────────────────────────────────
  if (successListingId) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 20 }}
          className="glass-card rounded-3xl p-10 border-glow max-w-md w-full text-center space-y-6"
        >
          {/* Animated check */}
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.1 }}
            className="mx-auto w-20 h-20 rounded-full bg-gradient-to-tr from-plasma to-aurora flex items-center justify-center shadow-xl shadow-plasma/30"
          >
            <CheckCircle className="text-white" size={40} />
          </motion.div>

          <div className="space-y-2">
            <h2 className="text-2xl font-heading font-bold text-starlight">{id ? 'Амжилттай засагдлаа!' : 'Амжилттай нийтлэгдлээ!'}</h2>
            <p className="text-nebula-text text-sm">Таны зар амжилттай {id ? 'засагдаж' : 'нийтлэгдэж'}, хэрэглэгчдэд харагдаж байна.</p>
          </div>

          <div className="flex flex-col gap-3 pt-2">
            {successListingId !== 'new' && (
              <button
                onClick={() => navigate(`/listings/${successListingId}`)}
                className="w-full py-3 px-6 rounded-xl bg-gradient-to-r from-plasma to-aurora text-white font-bold text-sm shadow-lg shadow-plasma/30 hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
              >
                <ArrowRight size={16} />
                Зараа үзэх
              </button>
            )}
            <button
              onClick={() => navigate('/dashboard')}
              className="w-full py-3 px-6 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-starlight font-semibold text-sm transition-colors flex items-center justify-center gap-2"
            >
              Миний зарууд руу очих
            </button>
            <button
              onClick={() => {
                setSuccessListingId(null);
                setStep(1);
              }}
              className="w-full py-3 px-6 rounded-xl text-nebula-text hover:text-starlight text-sm transition-colors"
            >
              + Дахин зар оруулах
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  if (fetchingListing) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center pt-24 pb-12 px-4">
        <RefreshCw className="animate-spin text-plasma mb-4" size={36} />
        <p className="text-starlight font-bold text-base">Зарын мэдээллийг ачаалж байна...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[85vh] flex items-center justify-center px-4 py-20">
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.4 }}
          className="glass-card max-w-lg w-full p-8 md:p-10 rounded-3xl border-glow relative overflow-hidden text-center space-y-8 shadow-2xl"
        >
          {/* Background Ambient Glow */}
          <div className="absolute -top-24 -left-24 w-60 h-60 bg-plasma/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-60 h-60 bg-nova/20 rounded-full blur-3xl pointer-events-none" />

          {/* Pro Badge & Icon Header */}
          <div className="relative z-10 space-y-4">
            <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-plasma/10 border border-plasma/30 text-plasma text-xs font-bold uppercase tracking-wider shadow-sm">
              <ShieldCheck size={14} className="animate-pulse" />
              <span>Pro Auth Gateway</span>
            </div>
            <h1 className="text-3xl md:text-4xl font-heading font-black text-starlight tracking-tight">
              Шинэ зар нийтлэхийн тулд <span className="bg-gradient-to-r from-plasma via-nova to-aurora bg-clip-text text-transparent">нэвтэрнэ үү</span>
            </h1>
            <p className="text-nebula-text text-sm md:text-base max-w-md mx-auto leading-relaxed">
              VMAX.mn платформ дээр үл хөдлөх хөрөнгөө мянга мянган худалдан авагчдад шууд баталгаатайгаар хүргээрэй.
            </p>
          </div>

          {/* Core Feature Highlights */}
          <div className="grid grid-cols-3 gap-3 pt-2 text-left">
            <div className="p-3 rounded-2xl bg-void/40 border border-white/5 space-y-1">
              <div className="text-plasma font-bold text-base md:text-lg">⚡ 1 мин</div>
              <div className="text-[11px] text-nebula-text leading-tight">Түргэн шуурхай нийтлэгдэнэ</div>
            </div>
            <div className="p-3 rounded-2xl bg-void/40 border border-white/5 space-y-1">
              <div className="text-aurora font-bold text-base md:text-lg">🔒 100%</div>
              <div className="text-[11px] text-nebula-text leading-tight">SMS Дугаар баталгаажсан</div>
            </div>
            <div className="p-3 rounded-2xl bg-void/40 border border-white/5 space-y-1">
              <div className="text-nova font-bold text-base md:text-lg">📢 Шэйр</div>
              <div className="text-[11px] text-nebula-text leading-tight">Social Постер авто үүснэ</div>
            </div>
          </div>

          {/* Error Message */}
          {authError && (
            <div className="p-3 rounded-xl bg-red-500/20 border border-red-500/40 text-red-300 text-xs font-semibold">
              ⚠️ {authError}
            </div>
          )}

          {/* Auth Action Buttons */}
          <div className="space-y-3 pt-2 relative z-10">
            <button
              onClick={handleGoogleAuth}
              disabled={authLoading}
              className="w-full bg-white text-gray-900 font-bold py-3.5 px-4 rounded-xl flex items-center justify-center space-x-3 hover:bg-gray-100 transition-all shadow-md active:scale-95 cursor-pointer text-sm"
            >
              <img src="https://www.svgrepo.com/show/475656/google-color.svg" alt="Google" className="w-5 h-5" />
              <span>Google-ээр үргэлжлүүлэх</span>
            </button>

            {/* Facebook OAuth Button (Temporarily commented out)
            <button
              onClick={handleFacebookAuth}
              disabled={authLoading}
              className="w-full bg-[#1877F2] text-white font-bold py-3.5 px-4 rounded-xl flex items-center justify-center space-x-3 hover:bg-[#0c66db] transition-all shadow-md active:scale-95 cursor-pointer text-sm"
            >
              <FacebookIcon />
              <span>Facebook-ээр үргэлжлүүлэх</span>
            </button>
            */}

            <div className="flex items-center py-1">
              <div className="flex-grow border-t border-white/10" />
              <span className="px-3 text-nebula-text text-xs uppercase tracking-wider">эсвэл</span>
              <div className="flex-grow border-t border-white/10" />
            </div>

            <button
              onClick={() => navigate('/login?redirect=/create-listing')}
              className="w-full bg-gradient-to-r from-plasma to-nova text-white-force font-bold py-3.5 px-4 rounded-xl hover:shadow-lg hover:shadow-plasma/30 transition-all text-sm cursor-pointer"
            >
              И-мэйл болон Нууц үгээр нэвтрэх
            </button>

            <p className="text-xs text-nebula-text pt-2">
              Шинэ хэрэглэгч үү?{' '}
              <button
                onClick={() => navigate('/register?redirect=/create-listing')}
                className="text-plasma font-semibold hover:underline cursor-pointer"
              >
                Бүртгүүлэх
              </button>
            </p>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div ref={pageTopRef} className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-12">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-card rounded-2xl p-8 border-glow">
        <h2 className="text-3xl font-heading font-bold text-glow mb-8 text-center">{id ? 'Зар засах' : t.createListing.title}</h2>

        <div className="flex justify-between mb-8 relative">
          <div className="absolute top-1/2 left-0 w-full h-1 bg-void -z-10 -translate-y-1/2">
            <div className="h-full bg-plasma transition-all duration-300" style={{ width: `${((step - 1) / 2) * 100}%` }}></div>
          </div>
          {[1, 2, 3].map((i) => (
            <div key={i} className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg transition-colors ${step >= i ? 'bg-plasma text-white-force shadow-lg shadow-plasma/30' : 'bg-void text-nebula-text'}`}>
              {i}
            </div>
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <h3 className="text-xl text-starlight font-bold mb-4">Ерөнхий мэдээлэл</h3>
            <div>
              <label className="block text-xs font-semibold text-nebula-text mb-1.5">Зарын төрөл</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setType('SALE')}
                  className={`py-3 px-2 sm:px-3 rounded-xl text-xs font-bold transition-all border text-center cursor-pointer ${
                    type === 'SALE'
                      ? 'bg-gradient-to-r from-plasma to-nova text-white-force border-plasma/40 shadow-lg shadow-plasma/25'
                      : 'bg-void/50 border-white/10 text-nebula-text hover:text-white hover:border-white/20'
                  }`}
                >
                  {t.listings.sale} (Зарах)
                </button>
                <button
                  type="button"
                  onClick={() => setType('RENT')}
                  className={`py-3 px-2 sm:px-3 rounded-xl text-xs font-bold transition-all border text-center cursor-pointer ${
                    type === 'RENT'
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white-force border-emerald-500/40 shadow-lg shadow-emerald-500/25'
                      : 'bg-void/50 border-white/10 text-nebula-text hover:text-white hover:border-white/20'
                  }`}
                >
                  {t.listings.rent} (Түрээслэх)
                </button>
                <button
                  type="button"
                  onClick={() => setType('DAILY_RENT')}
                  className={`py-3 px-2 sm:px-3 rounded-xl text-xs font-bold transition-all border text-center cursor-pointer flex items-center justify-center gap-1 ${
                    type === 'DAILY_RENT'
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white-force border-amber-500/40 shadow-lg shadow-amber-500/25'
                      : 'bg-void/50 border-white/10 text-nebula-text hover:text-white hover:border-white/20'
                  }`}
                >
                  <span>🌙 Хоногоор (Stay)</span>
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-nebula-text mb-1">Ангилал</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full bg-void/50 border border-white/10 rounded-xl px-4 py-3 text-starlight focus:outline-none focus:border-plasma">
                <option value="APARTMENT">{t.filters.apartment}</option>
                <option value="HOUSE">{t.filters.house}</option>
                <option value="LAND">{t.filters.land}</option>
                <option value="COMMERCIAL">{t.filters.commercial}</option>
                {/* <option value="RESORT">{t.filters.resort}</option> */}
              </select>

            </div>
            <div>
              <label className="block text-xs font-semibold text-nebula-text mb-1">Зарын гарчиг</label>
              <input
                type="text"
                value={title}
                onChange={(e) => { setTitle(e.target.value); if (step1Error) setStep1Error(''); }}
                placeholder={category === 'LAND' ? 'Жишээ: Төв аймаг Зуунмод, 0.07 га эзэмших эрхтэй тэгш газар зарна' : 'Жишээ: King Tower, 137мкв 3 өрөө байр зарна'}
                className="w-full bg-void/50 border border-white/10 rounded-xl px-4 py-3 text-starlight placeholder-nebula-text focus:outline-none focus:border-plasma"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-starlight flex items-center space-x-1">
                  <span>Холбоо барих утасны дугаар</span>
                  <span className="text-red-400">*</span>
                </label>
                <span className="text-[11px] text-emerald-400 font-bold bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-500/30 flex items-center space-x-1">
                  <CheckCircle2 size={12} />
                  <span>Бэлэн дугаар</span>
                </span>
              </div>

              <div className="relative">
                <Phone size={18} className="absolute left-3.5 top-3.5 text-emerald-400" />
                <input
                  type="tel"
                  required
                  value={contactPhone}
                  onChange={(e) => {
                    setContactPhone(e.target.value);
                    if (step1Error) setStep1Error('');
                  }}
                  placeholder={user?.phone ? `Жишээ: ${user.phone}` : 'Жишээ: 99999999'}
                  maxLength={12}
                  className="w-full bg-void/50 border border-emerald-500/40 focus:border-emerald-500 rounded-xl pl-11 pr-32 py-3 text-starlight placeholder-nebula-text focus:outline-none"
                />

                <div className="absolute right-2 top-2 flex items-center space-x-1.5">
                  {user?.phone && contactPhone !== user.phone && (
                    <button
                      type="button"
                      onClick={() => { setContactPhone(user.phone || ''); if (step1Error) setStep1Error(''); }}
                      className="text-[11px] bg-white/10 hover:bg-white/20 text-starlight px-2 py-1.5 rounded-lg border border-white/15 transition-all font-medium"
                      title="Үндсэн бүртгэлтэй дугаар луу буцаах"
                    >
                      Үндсэн
                    </button>
                  )}
                </div>
              </div>

              <p className="text-[11px] text-nebula-text flex items-center justify-between">
                <span>💡 Та бүртгэлтэй үндсэн дугаараа ашиглах эсвэл өөр шинэ дугаар оруулж болно.</span>
              </p>
            </div>

            {/* Display Name Option: User's Account Name vs System Default "Зарын эзэн" */}
            <div className="space-y-2.5 pt-1">
              <label className="text-xs font-semibold text-starlight flex items-center justify-between">
                <span className="flex items-center space-x-1.5">
                  <UserIcon size={14} className="text-plasma" />
                  <span>Зарын эзний харагдах нэр (Чат болон зар дээр)</span>
                </span>
                <span className="text-[10px] text-plasma-light bg-plasma/15 px-2 py-0.5 rounded-full border border-plasma/30">
                  {nameChoice === 'user' ? 'Өөрийн нэр' : 'Зарын эзэн'}
                </span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* Option 1: User's Account Name (users.name) */}
                <button
                  type="button"
                  onClick={() => {
                    setNameChoice('user');
                    setContactName(user?.name || '');
                  }}
                  className={`p-3 rounded-xl border text-left flex items-start space-x-3 transition-all cursor-pointer ${
                    nameChoice === 'user'
                      ? 'bg-plasma/20 border-plasma text-white shadow-md shadow-plasma/25 ring-1 ring-plasma'
                      : 'bg-void/40 border-white/10 text-slate-300 hover:border-white/20'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full border flex items-center justify-center mt-0.5 flex-shrink-0 ${
                      nameChoice === 'user'
                        ? 'border-plasma bg-plasma text-white'
                        : 'border-slate-500'
                    }`}
                  >
                    {nameChoice === 'user' && (
                      <div className="w-1.5 h-1.5 rounded-full bg-white" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">
                      {user?.name ? user.name : 'Өөрийн нэр (Бүртгэлтэй)'}
                    </p>
                    <p className="text-[10px] text-nebula-text mt-0.5">
                      Хэрэглэгчийн жинхэнэ нэрээр чатанд харагдана
                    </p>
                  </div>
                </button>

                {/* Option 2: System Default "Зарын эзэн" */}
                <button
                  type="button"
                  onClick={() => {
                    setNameChoice('default');
                    setContactName('Зарын эзэн');
                  }}
                  className={`p-3 rounded-xl border text-left flex items-start space-x-3 transition-all cursor-pointer ${
                    nameChoice === 'default'
                      ? 'bg-plasma/20 border-plasma text-white shadow-md shadow-plasma/25 ring-1 ring-plasma'
                      : 'bg-void/40 border-white/10 text-slate-300 hover:border-white/20'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full border flex items-center justify-center mt-0.5 flex-shrink-0 ${
                      nameChoice === 'default'
                        ? 'border-plasma bg-plasma text-white'
                        : 'border-slate-500'
                    }`}
                  >
                    {nameChoice === 'default' && (
                      <div className="w-1.5 h-1.5 rounded-full bg-white" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold">Зарын эзэн</p>
                    <p className="text-[10px] text-nebula-text mt-0.5">
                      Системийн default нэр (нууцлалтай)
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {step1Error && (
              <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-400 text-xs font-semibold">
                ⚠️ {step1Error}
              </div>
            )}

            <button
              type="button"
              onClick={handleNextStep1}
              className="w-full bg-gradient-to-r from-plasma to-nova text-white-force font-medium py-3 rounded-xl hover:shadow-lg hover:shadow-plasma/30 transition-all mt-4"
            >
              {t.createListing.next}
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <h3 className="text-xl text-starlight font-bold mb-2">Байршил & Үл Хөдлөх Хөрөнгийн Дэлгэрэнгүй Үзүүлэлтүүд</h3>

            <div className={`grid grid-cols-1 ${category === 'LAND' ? 'sm:grid-cols-2' : 'sm:grid-cols-3'} gap-4`}>
              <div>
                <label className="block text-xs font-semibold text-nebula-text mb-1">Улаанбаатарын Дүүрэг</label>
                <select value={district} onChange={(e) => setDistrict(e.target.value)} className="w-full bg-void/50 border border-white/10 rounded-xl px-4 py-3 text-starlight focus:outline-none focus:border-plasma">
                  <option value="Баянгол">{t.filters.districts.bayangol}</option>
                  <option value="Баянзүрх">{t.filters.districts.bayanzurkh}</option>
                  <option value="Сонгинохайрхан">{t.filters.districts.songinokhairkhan}</option>
                  <option value="Сүхбаатар">{t.filters.districts.sukhbaatar}</option>
                  <option value="Хан-Уул">{t.filters.districts.khanuul}</option>
                  <option value="Чингэлтэй">{t.filters.districts.chingeltei}</option>
                  <option value="Багануур">{t.filters.districts.baganuur}</option>
                  <option value="Багахангай">{t.filters.districts.bagakhangai}</option>
                  <option value="Налайх">{t.filters.districts.nalaikh}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-nebula-text mb-1">Хорооны дугаар / Хороо</label>
                <select
                  value={khoroo}
                  onChange={(e) => setKhoroo(e.target.value)}
                  className="w-full bg-void/50 border border-white/10 rounded-xl px-4 py-3 text-starlight focus:outline-none focus:border-plasma"
                >
                  {khorooList.length > 0 ? (
                    khorooList.map((kh) => (
                      <option key={kh} value={kh}>{kh}</option>
                    ))
                  ) : (
                    Array.from({ length: 25 }, (_, i) => `${i + 1}-р хороо`).map((kh) => (
                      <option key={kh} value={kh}>{kh}</option>
                    ))
                  )}
                </select>
              </div>

              {category !== 'LAND' && (
                <div>
                  <label className="block text-xs font-semibold text-nebula-text mb-1">Өрөөний тоо</label>
                  <select value={rooms} onChange={(e) => setRooms(e.target.value)} className="w-full bg-void/50 border border-white/10 rounded-xl px-4 py-3 text-starlight focus:outline-none focus:border-plasma">
                    <option value="1">1 өрөө</option>
                    <option value="2">2 өрөө</option>
                    <option value="3">3 өрөө</option>
                    <option value="4">4 өрөө</option>
                    <option value="5">5+ өрөө</option>
                  </select>
                </div>
              )}
            </div>

            {/* Category-Specific Special Feature Attribute Sections */}
            {category === 'HOUSE' && (
              <div className="p-4 bg-plasma/10 border border-plasma/30 rounded-2xl space-y-4">
                <div className="text-sm font-bold text-plasma flex items-center">
                  <span>🏡 Хаус / Таунхаус-ийн онцлог шинжүүд</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-nebula-text mb-1">
                      🌳 Эзэмшлийн газрын хэмжээ (м.кв)
                    </label>
                    <input
                      type="number"
                      value={landAreaSqm}
                      onChange={(e) => setLandAreaSqm(e.target.value)}
                      placeholder="Жишээ: 700 (м.кв)"
                      className="w-full bg-void/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-starlight focus:outline-none focus:border-plasma"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-nebula-text mb-1">
                      🏢 Барилгын давхрын тоо
                    </label>
                    <input
                      type="number"
                      value={totalFloors}
                      onChange={(e) => setTotalFloors(e.target.value)}
                      placeholder="Жишээ: 2 давхар"
                      className="w-full bg-void/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-starlight focus:outline-none focus:border-plasma"
                    />
                  </div>
                </div>

                {/* Heating system */}
                <div>
                  <label className="block text-xs font-semibold text-nebula-text mb-2">🔥 Халаалтын систем</label>
                  <div className="flex flex-wrap gap-2">
                    {['Төвийн халаалттай', 'Цахилгаан халаалттай', 'Паар/начны хосломол', 'Наран халаалттай', 'Гүний дулаан (Geothermal)'].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => toggleSingle(heatingType, opt, setHeatingType)}
                        className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${heatingType === opt
                          ? 'bg-plasma/30 border-plasma text-plasma'
                          : 'bg-void/50 border-white/15 text-nebula-text hover:border-plasma/50'
                          }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Water & Sewerage System */}
                <div>
                  <label className="block text-xs font-semibold text-nebula-text mb-2">💧 Цэвэр, бохир усны систем</label>
                  <div className="flex flex-wrap gap-2">
                    {['Төвийн шугамтай', 'Гүний цооногтой', 'Септик танктай', 'Зөөврийн устай', 'Био жорлонтой'].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => toggleSingle(waterSupply, opt, setWaterSupply)}
                        className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${waterSupply === opt
                          ? 'bg-aurora/30 border-aurora text-aurora'
                          : 'bg-void/50 border-white/15 text-nebula-text hover:border-aurora/50'
                          }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {category === 'COMMERCIAL' && (
              <div className="p-4 bg-aurora/10 border border-aurora/30 rounded-2xl space-y-4">
                <div className="text-sm font-bold text-aurora flex items-center">
                  <span>🏢 Оффис / Үйлчилгээний талбайн онцлог шинжүүд</span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-nebula-text mb-2">🏬 Талбайн зориулалт</label>
                  <div className="flex flex-wrap gap-2">
                    {['Оффисын талбай', 'Үйлчилгээний талбай', 'Дэлгүүр / Шоурум', 'Ресторан / Кафе', 'Үйлдвэр / Агуулах', 'Эмнэлэг / Салон'].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => toggleSingle(commercialType, opt, setCommercialType)}
                        className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${commercialType === opt
                          ? 'bg-aurora/30 border-aurora text-aurora'
                          : 'bg-void/50 border-white/15 text-nebula-text hover:border-aurora/50'
                          }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-nebula-text mb-1">
                      📐 Таазны өндөр (метр)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={ceilingHeight}
                      onChange={(e) => setCeilingHeight(e.target.value)}
                      placeholder="Жишээ: 3.5 (м)"
                      className="w-full bg-void/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-starlight focus:outline-none focus:border-aurora"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-nebula-text mb-1">
                      ⚡ Цахилгааны чадал (кВт)
                    </label>
                    <input
                      type="number"
                      value={powerCapacity}
                      onChange={(e) => setPowerCapacity(e.target.value)}
                      placeholder="Жишээ: 50 (кВт)"
                      className="w-full bg-void/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-starlight focus:outline-none focus:border-aurora"
                    />
                  </div>
                </div>

                {/* Entrance Type */}
                <div>
                  <label className="block text-xs font-semibold text-nebula-text mb-2">🚪 Орц гарц</label>
                  <div className="flex flex-wrap gap-2">
                    {['Тусдаа бие даасан орцтой', 'Нийтийн орцтой', 'Рампатай ачих буулгах хэсэгтэй', 'Төв замаас шууд орцтой'].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => toggleSingle(entranceType, opt, setEntranceType)}
                        className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${entranceType === opt
                          ? 'bg-plasma/30 border-plasma text-plasma'
                          : 'bg-void/50 border-white/15 text-nebula-text hover:border-plasma/50'
                          }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* HVAC */}
                <div>
                  <label className="block text-xs font-semibold text-nebula-text mb-2">❄️ Агааржуулалт & Хөргөлт</label>
                  <div className="flex flex-wrap gap-2">
                    {['Төвлөрсөн агааржуулалттай', 'Кондиционертэй', 'Бие даасан вентиляцитай', 'Цонхны салхивчтай'].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => toggleSingle(hvac, opt, setHvac)}
                        className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${hvac === opt
                          ? 'bg-nova/30 border-nova text-nova'
                          : 'bg-void/50 border-white/15 text-nebula-text hover:border-nova/50'
                          }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {category === 'LAND' && (
              <div className="p-5 bg-gradient-to-br from-emerald-500/10 via-void/60 to-plasma/10 border border-emerald-500/30 rounded-2xl space-y-5 shadow-lg">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center space-x-2">
                    <span className="text-xl">🏞️</span>
                    <div>
                      <h4 className="text-base font-bold text-starlight">Газрын дэлгэрэнгүй үзүүлэлтүүд</h4>
                      <p className="text-xs text-nebula-text">Газрын зориулалт, эзэмшил, дэд бүтэц зэрэг онцлох шинжүүдийг сонгоно уу</p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-emerald-400 bg-emerald-500/20 border border-emerald-500/30 px-2.5 py-1 rounded-full">
                    Газар
                  </span>
                </div>

                {/* 1. Газрын зориулалт (landUsage) */}
                <div>
                  <label className="block text-xs font-bold text-starlight mb-2 flex items-center space-x-1">
                    <span>📌 Газрын зориулалт</span>
                    <span className="text-red-400">*</span>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      'Гэр бүлийн хамтын хэрэгцээний (Амины орон сууц)',
                      'Зуслангийн зориулалттай',
                      'Худалдаа, нийтийн үйлчилгээ',
                      'Үйлдвэрлэл, агуулах, бааз',
                      'Газар тариалан / Мод үржүүлэг',
                      'Хөдөө аж ахуй / Фермер',
                      'ШТС, авто үйлчилгээ, зам дагуу',
                      'Аялал жуулчлал, амралт',
                    ].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => toggleSingle(landUsage, opt, setLandUsage)}
                        className={`text-xs px-3.5 py-2 rounded-xl border font-medium transition-all ${
                          landUsage === opt
                            ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300 font-bold shadow-md shadow-emerald-500/20'
                            : 'bg-void/50 border-white/10 text-nebula-text hover:border-emerald-500/40 hover:text-starlight'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Эзэмшлийн эрхийн төрөл & Гэрчилгээний хугацаа */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                  <div>
                    <label className="block text-xs font-bold text-starlight mb-2">📜 Эзэмшлийн эрхийн төрөл</label>
                    <div className="flex flex-wrap gap-2">
                      {[
                        'Өмчилсөн (100% өмчлөх эрхтэй)',
                        'Эзэмших эрхийн гэрчилгээтэй',
                        'Ашиглах эрхтэй',
                      ].map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => toggleSingle(ownershipType, opt, setOwnershipType)}
                          className={`text-xs px-3 py-1.5 rounded-xl border font-medium transition-all ${
                            ownershipType === opt
                              ? 'bg-plasma/30 border-plasma text-plasma font-bold'
                              : 'bg-void/50 border-white/10 text-nebula-text hover:border-plasma/40'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-starlight mb-2">⏳ Гэрчилгээний хугацаа</label>
                    <div className="flex flex-wrap gap-2">
                      {['Хугацаагүй (Өмчилсөн)', '15 жил', '20 жил', '30 жил', '40 жил', '5 жил'].map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => toggleSingle(certificateValidity, opt, setCertificateValidity)}
                          className={`text-xs px-3 py-1.5 rounded-xl border font-medium transition-all ${
                            certificateValidity === opt
                              ? 'bg-aurora/30 border-aurora text-aurora font-bold'
                              : 'bg-void/50 border-white/10 text-nebula-text hover:border-aurora/40'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 3. Гадаргуугийн байдал & Хашаа хамгаалалт */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                  <div>
                    <label className="block text-xs font-bold text-starlight mb-2">🌄 Гадаргуугийн байдал (Тогтоц)</label>
                    <div className="flex flex-wrap gap-2">
                      {[
                        'Тэгш тэгшхэн',
                        'Уулын энгэр / Бага зэрэг налуу',
                        'Дэнж / Өндөрлөг (Харагдац сайн)',
                        'Гол / Усны эх ойролцоо',
                        'Ойн захад / Модтой',
                      ].map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => toggleSingle(terrain, opt, setTerrain)}
                          className={`text-xs px-3 py-1.5 rounded-xl border font-medium transition-all ${
                            terrain === opt
                              ? 'bg-nova/30 border-nova text-nova font-bold'
                              : 'bg-void/50 border-white/10 text-nebula-text hover:border-nova/40'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-starlight mb-2">🧱 Хашаа, хамгаалалт</label>
                    <div className="flex flex-wrap gap-2">
                      {[
                        'Бүрэн төмөр / блокон хашаатай',
                        'Модон хашаатай',
                        'Торон хашаатай',
                        'Хашаагүй / Чөлөөт талбай',
                      ].map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => toggleSingle(fenceType, opt, setFenceType)}
                          className={`text-xs px-3 py-1.5 rounded-xl border font-medium transition-all ${
                            fenceType === opt
                              ? 'bg-amber-500/30 border-amber-400 text-amber-300 font-bold'
                              : 'bg-void/50 border-white/10 text-nebula-text hover:border-amber-500/40'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 4. Төв засмал замаас алслагдсан зай */}
                <div>
                  <label className="block text-xs font-bold text-starlight mb-2">🛣️ Төв засмал замаас алслал</label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      'Төв зам дагуу (0м)',
                      '100м - 500м',
                      '500м - 1км',
                      '1км - 3км',
                      '3км-ээс дээш',
                    ].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => toggleSingle(roadDistance, opt, setRoadDistance)}
                        className={`text-xs px-3 py-1.5 rounded-xl border font-medium transition-all ${
                          roadDistance === opt
                            ? 'bg-plasma/30 border-plasma text-plasma font-bold'
                            : 'bg-void/50 border-white/10 text-nebula-text hover:border-plasma/40'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 5. Дэд бүтэц, инженерийн шугам сүлжээ (Multi-select) */}
                <div>
                  <label className="block text-xs font-bold text-starlight mb-2 flex items-center justify-between">
                    <span>⚡ Дэд бүтэц, инженерийн шугам сүлжээ (Олон сонголттой)</span>
                    <span className="text-[11px] text-emerald-400 font-normal">Сонгосон: {landUtilities.length}</span>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      '⚡ Цахилгаан холбогдсон (220V)',
                      '⚡ Өндөр хүчдэл (380V / Дэд станц)',
                      '💧 Гүний худагтай (Устай)',
                      '🚰 Төвийн цэвэр усны шугамтай',
                      '🚽 Төвийн бохирын шугамтай',
                      '🛣️ Засмал замтай шууд залгаа',
                      '🛤️ Засмал замаас ойрхон',
                      '🌐 Шилэн кабель / Холбоотой',
                      '📐 Кадастрын зураг, нэгж талбар баталгаажсан',
                    ].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => toggleChip(landUtilities, opt, setLandUtilities)}
                        className={`text-xs px-3.5 py-2 rounded-xl border font-medium transition-all flex items-center space-x-1.5 ${
                          landUtilities.includes(opt)
                            ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300 font-semibold shadow-sm'
                            : 'bg-void/50 border-white/10 text-nebula-text hover:border-emerald-500/30 hover:text-starlight'
                        }`}
                      >
                        <span>{opt}</span>
                        {landUtilities.includes(opt) && <CheckCircle size={12} className="text-emerald-400" />}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Expanded Asset Attributes Form Grid (Apartment / House / Commercial) */}
            {category !== 'LAND' && (
              <div className="p-4 bg-void/40 border border-white/10 rounded-2xl space-y-4">
                <div className="text-sm font-bold text-plasma flex items-center">
                  <Layers size={16} className="mr-2" />
                  <span>{t.assetAttributes.title} (Энгийн үзүүлэлтүүд)</span>
                </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-nebula-text mb-1 flex items-center">
                    <Layers size={12} className="mr-1 text-plasma" />
                    <span>{t.assetAttributes.floor}</span>
                  </label>
                  <input type="number" value={floor} onChange={(e) => setFloor(e.target.value)} placeholder="9" className="w-full bg-void/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-starlight focus:outline-none focus:border-plasma" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-nebula-text mb-1 flex items-center">
                    <Building size={12} className="mr-1 text-plasma" />
                    <span>{t.assetAttributes.totalFloors}</span>
                  </label>
                  <input type="number" value={totalFloors} onChange={(e) => setTotalFloors(e.target.value)} placeholder="16" className="w-full bg-void/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-starlight focus:outline-none focus:border-plasma" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-nebula-text mb-1 flex items-center">
                    <Calendar size={12} className="mr-1 text-plasma" />
                    <span>{t.assetAttributes.yearBuilt}</span>
                  </label>
                  <input type="number" value={yearBuilt} onChange={(e) => setYearBuilt(e.target.value)} placeholder="2020" className="w-full bg-void/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-starlight focus:outline-none focus:border-plasma" />
                </div>
              </div>

              {/* Construction Type — Single Chip */}
              <div>
                <label className="block text-xs font-semibold text-nebula-text mb-2 flex items-center">
                  <Building size={12} className="mr-1 text-plasma" />
                  <span>{t.assetAttributes.constructionType}</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {['Бүрэн цутгамал', 'Төмөр бетонон', 'Тоосгон', 'Панелан', 'Модон', 'Металл каркасан'].map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => toggleSingle(constructionType, opt, setConstructionType)}
                      className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${constructionType === opt
                        ? 'bg-plasma/30 border-plasma text-plasma'
                        : 'bg-void/50 border-white/15 text-nebula-text hover:border-plasma/50'
                        }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Condition — Single Chip */}
              <div>
                <label className="block text-xs font-semibold text-nebula-text mb-2 flex items-center">
                  <Wrench size={12} className="mr-1 text-plasma" />
                  <span>{t.assetAttributes.condition}</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {['🆕 Шинэ (Оршин сууж байгаагүй)', '✅ Бүрэн засварласан', '🟡 Дунд зэрэг', '🔧 Засвар шаардлагатай', '🏗️ Засварын явцтай'].map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => toggleSingle(condition, opt, setCondition)}
                      className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${condition === opt
                        ? 'bg-aurora/30 border-aurora text-aurora'
                        : 'bg-void/50 border-white/15 text-nebula-text hover:border-aurora/50'
                        }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Window Directions — Multi Chip */}
              <div>
                <label className="block text-xs font-semibold text-nebula-text mb-2 flex items-center">
                  <Compass size={12} className="mr-1 text-plasma" />
                  <span>{t.assetAttributes.windowDirections}</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {['Урагшаа (Өмнө)', 'Зүүн', 'Баруун', 'Хойшоо', 'Зүүн урагшаа', 'Баруун урагшаа', 'Зүүн хойшоо', 'Баруун хойшоо'].map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      onClick={() => {
                        const parts = windowDirections ? windowDirections.split(', ').filter(Boolean) : [];
                        const newParts = parts.includes(dir) ? parts.filter((p) => p !== dir) : [...parts, dir];
                        setWindowDirections(newParts.join(', '));
                      }}
                      className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${windowDirections.includes(dir)
                        ? 'bg-plasma/30 border-plasma text-plasma'
                        : 'bg-void/50 border-white/15 text-nebula-text hover:border-plasma/50'
                        }`}
                    >
                      {dir}
                    </button>
                  ))}
                </div>
              </div>

              {/* Garage — Single Chip */}
              <div>
                <label className="block text-xs font-semibold text-nebula-text mb-2 flex items-center">
                  <Car size={12} className="mr-1 text-plasma" />
                  <span>{t.assetAttributes.garage}</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {['Дулаан гарааштай', 'Гадна зогсоолтой', 'Газар доорх гараажтай', 'Зогсоолгүй'].map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => toggleSingle(garage, opt, setGarage)}
                      className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${garage === opt
                        ? 'bg-plasma/30 border-plasma text-plasma'
                        : 'bg-void/50 border-white/15 text-nebula-text hover:border-plasma/50'
                        }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Elevator + Balcony — Single Chips side by side */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-nebula-text mb-2">🛗 Лифт</label>
                  <div className="flex flex-wrap gap-2">
                    {['Лифттэй', '2+ хурдан лифттэй', 'Лифтгүй'].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => toggleSingle(elevator, opt, setElevator)}
                        className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${elevator === opt
                          ? 'bg-aurora/30 border-aurora text-aurora'
                          : 'bg-void/50 border-white/15 text-nebula-text hover:border-aurora/50'
                          }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-nebula-text mb-2">🪟 Тагт</label>
                  <div className="flex flex-wrap gap-2">
                    {['1 тагттай', '2 тагттай', '3+ тагттай', 'Шилэн вакум тагттай', 'Тагтгүй'].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => toggleSingle(balcony, opt, setBalcony)}
                        className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${balcony === opt
                          ? 'bg-aurora/30 border-aurora text-aurora'
                          : 'bg-void/50 border-white/15 text-nebula-text hover:border-aurora/50'
                          }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

            {/* Payment Terms & Amenities Section */}
            <div className="p-4 bg-void/40 border border-white/10 rounded-2xl space-y-4">
              {/* Payment Terms — Multi Chip */}
              <div>
                <label className="block text-xs font-semibold text-nebula-text mb-2">💳 Төлбөрийн нөхцөл</label>
                <div className="flex flex-wrap gap-2">
                  {(type === 'RENT'
                    ? ['1+1 сар', '3+1 сар', '6+1 сар', '12 сар урьдчилан', '2 сарын барьцаатай', 'Уян хатан нөхцөлтэй']
                    : category === 'APARTMENT'
                      ? ['Бэлэн төлбөр', '6%-ийн ипотек зээл', '8%-ийн ипотек зээл', 'Хувааж төлөх боломжтой', 'Бартер авна (машин, ҮХХ)', 'Үнэ тохиролцоно']
                      : ['Бэлэн төлбөр', 'Хувааж төлөх боломжтой', 'Бартер авна (машин, ҮХХ)', 'Банкны зээлээр', 'Үнэ тохиролцоно']
                  ).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => toggleChip(paymentTerms, opt, setPaymentTerms)}
                      className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${paymentTerms.includes(opt)
                        ? 'bg-nova/30 border-nova text-nova'
                        : 'bg-void/50 border-white/15 text-nebula-text hover:border-nova/50'
                        }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Amenities — Multi Chip Tags for Apartment/House/Commercial */}
              {category !== 'LAND' && (
                <div>
                  <label className="block text-xs font-semibold text-nebula-text mb-2">✨ Давуу тал / Тоноглол (Amenities)</label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      '🛡️ 24/7 харуул хамгаалалт',
                      '🚗 Дулаан зогсоол',
                      '☀️ Наран талтай',
                      '🌳 Хүүхдийн тоглоомын талбай',
                      '🏫 Сургууль, цэцэрлэгт ойр',
                      '🛋️ Тавилгатай үлдэнэ',
                      '⚡ Ухаалаг систем (Smart Home)',
                      '💧 Төвийн шугам бүрэн',
                      '📜 Гэрчилгээ бэлэн',
                      '🏊 Усан бассейн',
                      '🏋️ Фитнесс заал',
                      '🔐 Хаалттай хотхон',
                      '🛗 Хурдан лифт',
                      '🪟 Шилэн вакум тагт',
                      '🔥 Шалны дулаалга',
                      '🌐 Хурдан интернет',
                    ].map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleChip(amenities, tag, setAmenities)}
                        className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${amenities.includes(tag)
                          ? 'bg-gold/20 border-gold/70 text-gold'
                          : 'bg-void/50 border-white/15 text-nebula-text hover:border-gold/40'
                          }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Google Map Location Picker */}
            <LocationPicker
              latitude={lat}
              longitude={lng}
              onChange={(newLat, newLng) => {
                setLat(newLat);
                setLng(newLng);
              }}
            />

            {type === 'DAILY_RENT' && (
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 space-y-3">
                <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                  <span>🛎️</span>
                  <span>Хоногоор түрээслэх (Stay) тохиргоо</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-nebula-text mb-1">Зочдын тоо</label>
                    <input
                      type="number"
                      min="1"
                      max="30"
                      value={maxGuests}
                      onChange={(e) => setMaxGuests(e.target.value)}
                      placeholder="2"
                      className="w-full bg-void/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-starlight focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-nebula-text mb-1">Ирэх цаг (Check-in)</label>
                    <input
                      type="text"
                      value={checkInTime}
                      onChange={(e) => setCheckInTime(e.target.value)}
                      placeholder="14:00"
                      className="w-full bg-void/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-starlight focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-nebula-text mb-1">Гарах цаг (Check-out)</label>
                    <input
                      type="text"
                      value={checkOutTime}
                      onChange={(e) => setCheckOutTime(e.target.value)}
                      placeholder="12:00"
                      className="w-full bg-void/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-starlight focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <PriceInput
                value={price}
                onChange={setPrice}
                label={
                  type === 'DAILY_RENT'
                    ? "Хоногийн түрээсийн үнэ (₮)"
                    : isSaleDiscountEnabled
                    ? "Хямдралтай үнэ (₮)"
                    : type === 'RENT'
                    ? "Сарын түрээсийн үнэ (₮)"
                    : "Нийт үнэ (₮)"
                }
                placeholder={type === 'DAILY_RENT' ? "Жишээ: 120,000" : "Жишээ: 850,000,000"}
                showQuickAmounts
                mode={type === 'DAILY_RENT' ? 'daily' : type === 'RENT' ? 'rent' : 'sale'}
                required
              />
              <div>
                <label className="block text-xs font-semibold text-nebula-text mb-1.5 flex items-center justify-between">
                  <span>{category === 'LAND' ? 'Газрын талбай (м.кв / га)' : 'Талбай (м.кв)'}</span>
                  {category === 'LAND' && Number(areaSqm) > 0 && (
                    <span className="text-emerald-400 font-bold text-[11px] bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                      {Number(areaSqm) >= 10000
                        ? `${(Number(areaSqm) / 10000).toFixed(2)} га`
                        : `${(Number(areaSqm) / 10000).toFixed(3)} га (${areaSqm} м²)`}
                    </span>
                  )}
                </label>
                <input
                  type="number"
                  value={areaSqm}
                  onChange={(e) => setAreaSqm(e.target.value)}
                  placeholder={category === 'LAND' ? "Жишээ: 700 (м.кв)" : "137"}
                  className="w-full bg-void/50 border border-white/10 rounded-xl px-4 py-3 text-starlight placeholder-nebula-text focus:outline-none focus:border-plasma text-sm"
                />
                {category === 'LAND' && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {[
                      { label: '0.05 га (500 м²)', sqm: '500' },
                      { label: '0.07 га (700 м²)', sqm: '700' },
                      { label: '0.10 га (1,000 м²)', sqm: '1000' },
                      { label: '0.15 га (1,500 м²)', sqm: '1500' },
                      { label: '0.5 га (5,000 м²)', sqm: '5000' },
                      { label: '1 га (10,000 м²)', sqm: '10000' },
                      { label: '2 га (20,000 м²)', sqm: '20000' },
                    ].map((item) => (
                      <button
                        key={item.sqm}
                        type="button"
                        onClick={() => setAreaSqm(item.sqm)}
                        className={`text-[10px] px-2 py-1 rounded-lg border font-medium transition-all ${
                          areaSqm === item.sqm
                            ? 'bg-emerald-500/30 border-emerald-400 text-emerald-300 font-bold'
                            : 'bg-void/40 border-white/10 text-nebula-text hover:border-emerald-500/40'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Limited-Time Sale Discount Option */}
            <div className="bg-amber-500/10 dark:bg-amber-500/15 border border-amber-500/30 rounded-2xl p-4 space-y-4 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <span className="text-xl">🔥</span>
                  <div>
                    <h4 className="text-sm font-bold text-amber-950 dark:text-amber-100">Хугацаатай хямдрал зарлах</h4>
                    <p className="text-xs text-amber-900/80 dark:text-amber-200/80 font-medium">Зард хямдралын тэмдэглэгээ ба үндсэн үнийн зураасан цуцлалт харагдана</p>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isSaleDiscountEnabled}
                    onChange={(e) => {
                      setIsSaleDiscountEnabled(e.target.checked);
                      if (!e.target.checked) setOriginalPriceInput('');
                    }}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-300 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
                </label>
              </div>

              {isSaleDiscountEnabled && (
                <div className="pt-2 border-t border-white/10 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <PriceInput
                      value={originalPriceInput}
                      onChange={setOriginalPriceInput}
                      label="Үндсэн (хямдрахаас өмнөх) үнэ (₮)"
                      placeholder="Жишээ: 1,000,000,000"
                      showQuickAmounts
                      mode={type === 'RENT' ? 'rent' : 'sale'}
                    />
                    <div>
                      <label className="block text-xs font-semibold text-nebula-text mb-1.5">
                        Хямдралын үргэлжлэх хугацаа
                      </label>
                      <div className="grid grid-cols-4 gap-2">
                        {['3', '7', '14', '30'].map((days) => (
                          <button
                            key={days}
                            type="button"
                            onClick={() => setSaleDurationDays(days)}
                            className={`py-2.5 px-3 rounded-xl text-xs font-medium border transition-all ${saleDurationDays === days
                              ? 'bg-plasma text-white border-plasma shadow-md shadow-plasma/20'
                              : 'bg-void/50 border-white/10 text-nebula-text hover:text-starlight'
                              }`}
                          >
                            {days} хоног
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {Number(parsePrice(originalPriceInput)) > Number(parsePrice(price)) && Number(parsePrice(price)) > 0 && (
                    <div className="flex items-center justify-between bg-void/40 rounded-xl p-3 border border-white/5 text-xs">
                      <div className="flex items-center space-x-2">
                        <span className="bg-red-500/20 text-red-400 font-bold px-2 py-0.5 rounded-full border border-red-500/30">
                          🔥 -{Math.round(((Number(parsePrice(originalPriceInput)) - Number(parsePrice(price))) / Number(parsePrice(originalPriceInput))) * 100)}% Хямдрал
                        </span>
                        <span className="text-nebula-text">
                          Үндсэн үнэ: <span className="line-through text-starlight/60">{Number(parsePrice(originalPriceInput)).toLocaleString()}₮</span> → Хямдралтай үнэ: <span className="text-emerald-400 font-bold">{Number(parsePrice(price)).toLocaleString()}₮</span>
                        </span>
                      </div>
                      <span className="text-amber-400 font-medium">{saleDurationDays} хоногийн дараа автоматаар үндсэн үнэндээ буцна</span>
                    </div>
                  )}
                </div>
              )}
            </div>

                        {/* AI Assistant for Description and Price Estimation */}
            <AiListingAssistant
              type={type}
              category={category}
              district={district}
              khoroo={khoroo}
              location={title || location}
              title={title}
              description={description}
              areaSqm={areaSqm}
              rooms={rooms}
              floor={floor}
              totalFloors={totalFloors}
              price={parsePrice(price)}
              images={uploadedUrls.length > 0 ? uploadedUrls : imagePreviews}
              excludeListingId={id}
              highlights={[
                condition ? condition : null,
                windowDirections ? `${windowDirections} харсан цонхтой` : null,
                garage ? 'Дулаан зогсоолтой' : null,
              ].filter(Boolean) as string[]}
              onDescriptionGenerated={(desc: string) => setDescription(desc)}
              onTitleSuggested={(suggested: string) => setTitle(suggested)}
              onConditionSuggested={(cond: string) => setCondition(cond)}
            />

            <div>
              <label className="block text-xs font-semibold text-nebula-text mb-1">Тайлбар</label>
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="King Tower-д 137мкв 3 өрөө байр зарна..." rows={3} className="w-full bg-void/50 border border-white/10 rounded-xl px-4 py-3 text-starlight placeholder-nebula-text focus:outline-none focus:border-plasma resize-none"></textarea>
            </div>

            <div className="flex space-x-4 pt-2">
              <button onClick={() => setStep(1)} className="w-1/2 bg-void/50 border border-white/10 text-starlight font-medium py-3 rounded-xl hover:bg-plasma/20 transition-all">Буцах</button>
              <button onClick={() => setStep(3)} className="w-1/2 bg-gradient-to-r from-plasma to-nova text-white-force font-medium py-3 rounded-xl hover:shadow-lg hover:shadow-plasma/30 transition-all">Дараах</button>
            </div>
          </div>
        )}

        {step === 3 && (
          <motion.div
            key="step3"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="glass-card p-6 sm:p-8 rounded-3xl border border-white/10 space-y-6"
          >
            <div>
              <h3 className="text-xl font-heading font-black text-starlight mb-1">
                {t.createListing.mediaTitle}
              </h3>
              <p className="text-xs text-nebula-text">
                {t.createListing.mediaSubtitle}
              </p>
            </div>

            {/* ── 15-Second Walkthrough Reel Uploader ────────────────────────── */}
            <div className="p-4 rounded-2xl bg-void/50 border border-plasma/20 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-starlight flex items-center gap-1.5">
                    <span>{t.createListing.reelTitle}</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-red-500 text-white animate-pulse">
                      NEW
                    </span>
                  </h4>
                  <p className="text-[11px] text-nebula-text">
                    {t.createListing.reelSubtitle}
                  </p>
                </div>
              </div>

              {videoPreview && (
                <button
                  type="button"
                  onClick={handleRemoveVideo}
                  className="text-xs text-red-400 hover:text-red-300 flex items-center space-x-1 font-semibold px-2.5 py-1 rounded-lg bg-red-500/10 border border-red-500/30 cursor-pointer"
                >
                  <X size={13} />
                  <span>{t.createListing.deletePhoto}</span>
                </button>
              )}
            </div>

            {/* Hidden Video Input */}
            <input
              type="file"
              ref={videoInputRef}
              accept="video/mp4,video/webm,video/quicktime,video/*"
              className="hidden"
              onChange={handleVideoSelect}
            />

            {videoError && (
              <div className="p-3 bg-red-500/15 border border-red-500/30 rounded-xl text-red-300 text-xs font-medium">
                {videoError}
              </div>
            )}

            {videoPreview ? (
              <div className="relative rounded-2xl overflow-hidden border border-plasma/50 bg-black max-w-[280px] sm:max-w-[320px] mx-auto aspect-[9/16] max-h-[500px] shadow-2xl group select-none">
                <video
                  ref={previewVideoRef}
                  src={getImageUrl(videoPreview)}
                  autoPlay
                  loop
                  playsInline
                  muted={isVideoMuted}
                  className="w-full h-full object-cover cursor-pointer"
                  onClick={() => {
                    if (previewVideoRef.current) {
                      if (previewVideoRef.current.paused) {
                        previewVideoRef.current.play();
                        setIsVideoPlaying(true);
                      } else {
                        previewVideoRef.current.pause();
                        setIsVideoPlaying(false);
                      }
                    }
                  }}
                  onPlay={() => setIsVideoPlaying(true)}
                  onPause={() => setIsVideoPlaying(false)}
                />

                {/* Top Floating Controls */}
                <div className="absolute top-3 inset-x-3 flex items-center justify-between pointer-events-none z-20">
                  <div className="flex items-center gap-1.5 pointer-events-auto">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveVideo();
                      }}
                      className="p-1.5 rounded-full bg-black/60 hover:bg-red-500/80 text-white backdrop-blur-md transition-all shadow-md cursor-pointer"
                      title="Устгах"
                    >
                      <Trash2 size={13} />
                    </button>
                    <span className="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-white text-[11px] font-bold border border-white/10 shadow-sm">
                      📹 {videoDuration ? `${Math.round(videoDuration)}s` : '90s Reel'}
                    </span>
                  </div>

                  <div className="pointer-events-auto">
                    {uploadingVideo ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-plasma/30 border border-plasma/60 text-plasma text-[11px] font-bold backdrop-blur-md shadow-md animate-pulse">
                        <RefreshCw className="animate-spin" size={11} />
                        <span>Хуулж байна...</span>
                      </span>
                    ) : uploadedVideoUrl ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[11px] font-semibold backdrop-blur-md shadow-md">
                        <CheckCircle size={11} />
                        <span>Бэлэн</span>
                      </span>
                    ) : null}
                  </div>
                </div>

                {/* Center Play Indicator when paused */}
                {!isVideoPlaying && (
                  <div
                    onClick={() => {
                      if (previewVideoRef.current) {
                        previewVideoRef.current.play();
                        setIsVideoPlaying(true);
                      }
                    }}
                    className="absolute inset-0 flex items-center justify-center bg-black/30 backdrop-blur-[2px] cursor-pointer z-10"
                  >
                    <div className="w-14 h-14 rounded-full bg-plasma/90 text-white flex items-center justify-center shadow-xl shadow-plasma/40 pl-0.5 hover:scale-105 transition-transform">
                      <Play size={26} fill="currentColor" />
                    </div>
                  </div>
                )}

                {/* Bottom Sound & Replace Controls */}
                <div className="absolute bottom-3 inset-x-3 flex items-center justify-between z-20 pointer-events-none">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      videoInputRef.current?.click();
                    }}
                    className="px-3 py-1 rounded-full bg-black/60 hover:bg-black/80 text-white/90 text-[11px] font-medium backdrop-blur-md border border-white/10 transition-all cursor-pointer shadow-md pointer-events-auto"
                  >
                    Өөр бичлэг сонгох
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (previewVideoRef.current) {
                        previewVideoRef.current.muted = !isVideoMuted;
                      }
                      setIsVideoMuted((prev) => !prev);
                    }}
                    className="p-2 rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-md border border-white/10 transition-all cursor-pointer shadow-md pointer-events-auto"
                    title={isVideoMuted ? 'Дуу асаах' : 'Дуу хаах'}
                  >
                    {isVideoMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                  </button>
                </div>
              </div>
            ) : (
              <div
                onClick={() => videoInputRef.current?.click()}
                className="border-2 border-dashed border-plasma/30 rounded-xl p-5 text-center hover:border-plasma transition-all cursor-pointer bg-void/30 hover:bg-plasma/10 flex flex-col items-center justify-center space-y-2"
              >
                <div className="w-12 h-12 rounded-full bg-plasma/20 text-plasma flex items-center justify-center shadow-lg shadow-plasma/20">
                  <Upload size={20} />
                </div>
                <div>
                  <span className="text-sm font-bold text-starlight block">
                    {t.createListing.reelSelect}
                  </span>
                  <span className="text-[11px] text-nebula-text block mt-0.5">
                    {t.createListing.reelHint}
                  </span>
                </div>
              </div>
            )}

            {/* ── Photo Gallery Section ───────────────────────────────────────── */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-starlight flex items-center gap-1.5">
                  <ImageIcon size={16} className="text-plasma" />
                  <span>{t.createListing.galleryTitle}</span>
                </h4>
                <span className="text-xs text-nebula-text">
                  {imagePreviews.length} photos
                </span>
              </div>

              {/* Hidden File Input */}
              <input
                type="file"
                ref={fileInputRef}
                multiple
                accept="image/*"
                className="hidden"
                onChange={handleImageSelect}
              />

              {/* Drag & Drop Upload Zone */}
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDropDropzone}
                className="border-2 border-dashed border-white/20 rounded-2xl p-6 text-center hover:border-plasma transition-all cursor-pointer bg-void/40 hover:bg-plasma/10"
              >
                <div className="text-plasma mb-2 flex justify-center">
                  {uploadingImages ? (
                    <Upload className="h-10 w-10 animate-bounce text-plasma" />
                  ) : (
                    <ImageIcon className="h-10 w-10 text-plasma" />
                  )}
                </div>
                <div className="text-sm font-bold text-starlight mb-1">
                  {uploadingImages ? t.common.loading : t.createListing.photoSelect}
                </div>
                <div className="text-xs text-nebula-text">
                  {t.createListing.photoHint}
                </div>
              </div>
            </div>

            {/* Uploaded Image Previews Grid with Drag & Drop Reordering */}
            {imagePreviews.length > 0 && (
              <div className="space-y-3 pt-2">
                <div className="text-xs font-semibold text-starlight flex items-center justify-between">
                  <span>{imagePreviews.length} photos</span>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-plasma hover:underline text-xs flex items-center space-x-1 font-semibold cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>{t.createListing.addPhotos}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                  {imagePreviews.map((src, idx) => {
                    const isMain = idx === 0;

                    return (
                      <div
                        key={idx}
                        draggable
                        onDragStart={() => handleDragStartThumbnail(idx)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => handleDropThumbnail(idx)}
                        className={`group relative rounded-2xl sm:rounded-xl overflow-hidden border transition-all bg-cosmic shadow-md ${isMain
                          ? 'border-plasma ring-2 ring-plasma/60 sm:ring-plasma/50 shadow-plasma/30'
                          : 'border-white/10 hover:border-plasma/40'
                          }`}
                      >
                        {/* Image Preview Container */}
                        <div className="h-40 sm:h-32 w-full overflow-hidden relative bg-black/40">
                          <img
                            src={src}
                            alt={`Photo ${idx + 1}`}
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?q=80&w=800&auto=format&fit=crop';
                            }}
                            className="w-full h-full object-cover sm:group-hover:scale-105 transition-transform"
                          />

                          {/* ── Desktop Controls: Top Overlay (Restored like before on large screens) ── */}
                          <div className="hidden sm:flex absolute top-2 left-2 right-2 justify-between items-center z-10">
                            {/* Make Main / Cover Star Button */}
                            <button
                              type="button"
                              onClick={() => handleMakeMain(idx)}
                              title={isMain ? t.createListing.makeMain : t.createListing.setMain}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1.5 backdrop-blur-md transition-all text-white-force cursor-pointer ${isMain
                                ? 'bg-gradient-to-r from-plasma to-nova text-white-force shadow-lg shadow-plasma/50 ring-1 ring-white/50 font-bold'
                                : 'bg-black/80 hover:bg-plasma text-white-force ring-1 ring-white/30 shadow'
                                }`}
                            >
                              <Star size={13} className={isMain ? 'fill-white text-white' : 'text-amber-300 fill-amber-300'} />
                              <span className="text-white-force">{isMain ? t.createListing.makeMain : t.createListing.setMain}</span>
                            </button>

                            <div className="flex items-center space-x-1">
                              {/* Edit / Adjust Photo Button */}
                              <button
                                type="button"
                                onClick={() => startEditImage(idx)}
                                className="p-1.5 bg-black/80 hover:bg-plasma text-white-force rounded-lg transition-colors ring-1 ring-white/30 shadow backdrop-blur-md flex items-center justify-center cursor-pointer"
                                title={t.createListing.editPhoto}
                              >
                                <Edit3 size={13} className="text-white-force" />
                              </button>

                              {/* Delete Button */}
                              <button
                                type="button"
                                onClick={() => handleRemoveImage(idx)}
                                className="p-1.5 bg-black/80 hover:bg-red-500 text-white-force rounded-lg transition-colors ring-1 ring-white/30 shadow backdrop-blur-md cursor-pointer"
                                title={t.createListing.deletePhoto}
                              >
                                <X size={14} className="text-white-force" />
                              </button>
                            </div>
                          </div>

                          {/* ── Desktop Controls: Bottom Overlay (Restored like before on large screens) ── */}
                          <div className="hidden sm:flex absolute bottom-2 left-2 right-2 justify-between items-center z-10">
                            <div className="flex items-center space-x-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => reorderImage(idx, idx - 1)}
                                className="p-1.5 bg-black/80 text-white-force hover:bg-plasma rounded-lg disabled:opacity-30 ring-1 ring-white/30 shadow backdrop-blur-md transition-colors cursor-pointer"
                                title="Previous"
                              >
                                <ArrowLeft size={12} className="text-white-force" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === imagePreviews.length - 1}
                                onClick={() => reorderImage(idx, idx + 1)}
                                className="p-1.5 bg-black/80 text-white-force hover:bg-plasma rounded-lg disabled:opacity-30 ring-1 ring-white/30 shadow backdrop-blur-md transition-colors cursor-pointer"
                                title="Next"
                              >
                                <ArrowRight size={12} className="text-white-force" />
                              </button>
                            </div>
                            <div className="flex items-center space-x-1 text-[11px] text-white-force font-semibold bg-black/80 px-2 py-1 rounded-lg backdrop-blur-md ring-1 ring-white/30 shadow">
                              <GripVertical size={12} className="text-white-force opacity-80" />
                              <span className="text-white-force">#{idx + 1}</span>
                            </div>
                          </div>

                          {/* ── Mobile-Only Overlay Elements ── */}
                          {/* Image Badges: Order & Main indicator */}
                          <div className="sm:hidden absolute top-2.5 left-2.5 flex items-center gap-1.5 z-10 pointer-events-none">
                            <span className="px-2.5 py-1 rounded-lg text-xs font-black bg-plasma/90 text-white border border-white/40 shadow-lg shadow-plasma/40 backdrop-blur-md flex items-center gap-1 tracking-wide">
                              <span className="text-[10px] opacity-80">№</span>
                              <span>{idx + 1}</span>
                            </span>
                            {isMain && (
                              <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-gradient-to-r from-plasma to-nova text-white border border-white/30 shadow-md shadow-plasma/40 flex items-center gap-1">
                                <Star size={12} className="fill-white text-white" />
                                <span>{t.createListing.makeMain}</span>
                              </span>
                            )}
                          </div>

                          {/* Quick Delete Button directly on top-right of Image on Mobile */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveImage(idx);
                            }}
                            className="sm:hidden absolute top-2.5 right-2.5 w-8 h-8 flex items-center justify-center bg-red-600/90 hover:bg-red-500 active:scale-90 text-white rounded-lg border border-white/40 shadow-lg shadow-red-950/60 backdrop-blur-md transition-all z-20 cursor-pointer"
                            title={t.createListing.deletePhoto}
                          >
                            <X size={16} className="text-white font-bold" />
                          </button>

                          {/* Reorder Buttons on Mobile */}
                          <div className="sm:hidden absolute bottom-2.5 left-2.5 flex items-center space-x-1.5 z-10">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => reorderImage(idx, idx - 1)}
                              className="w-8 h-8 flex items-center justify-center bg-void/90 text-starlight hover:text-white hover:bg-plasma active:scale-90 rounded-lg disabled:opacity-20 border border-plasma/40 hover:border-plasma shadow-lg shadow-black/60 backdrop-blur-md transition-all cursor-pointer"
                              title="Урагшлуулах / Дээшлүүлэх"
                            >
                              <ArrowUp size={16} className="text-starlight hover:text-white" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === imagePreviews.length - 1}
                              onClick={() => reorderImage(idx, idx + 1)}
                              className="w-8 h-8 flex items-center justify-center bg-void/90 text-starlight hover:text-white hover:bg-plasma active:scale-90 rounded-lg disabled:opacity-20 border border-plasma/40 hover:border-plasma shadow-lg shadow-black/60 backdrop-blur-md transition-all cursor-pointer"
                              title="Хойшлуулах / Доошлуулах"
                            >
                              <ArrowDown size={16} className="text-starlight hover:text-white" />
                            </button>
                          </div>
                        </div>

                        {/* Dedicated Bottom Actions Bar (Mobile Only, hidden on large screens) */}
                        <div className="sm:hidden p-2.5 bg-void/95 border-t border-white/10 flex items-center gap-2">
                          {/* Make Main Button */}
                          {!isMain ? (
                            <button
                              type="button"
                              onClick={() => handleMakeMain(idx)}
                              className="flex-1 min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-plasma/10 hover:bg-plasma/30 active:bg-plasma/50 text-starlight hover:text-white border border-plasma/30 hover:border-plasma transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                              title={t.createListing.setMain}
                            >
                              <Star size={14} className="text-amber-300 fill-amber-300 shrink-0" />
                              <span className="truncate">{t.createListing.setMain}</span>
                            </button>
                          ) : (
                            <div className="flex-1 min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-plasma to-nova border border-white/20 shadow-sm flex items-center justify-center gap-1.5">
                              <Star size={14} className="fill-white text-white shrink-0" />
                              <span className="truncate">{t.createListing.makeMain}</span>
                            </div>
                          )}

                          {/* Edit Button */}
                          <button
                            type="button"
                            onClick={() => startEditImage(idx)}
                            className="min-h-[38px] px-3 py-1.5 bg-plasma/20 hover:bg-plasma active:scale-95 text-plasma hover:text-white border border-plasma/40 rounded-xl transition-all flex items-center justify-center cursor-pointer shadow-sm shrink-0"
                            title={t.createListing.editPhoto}
                          >
                            <Edit3 size={15} className="shrink-0" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex space-x-4 mt-8">
              <button
                type="button"
                onClick={() => {
                  setStep(2);
                  window.scrollTo(0, 0);
                }}
                className="w-1/2 bg-void/50 border border-white/10 text-starlight font-medium py-3 rounded-xl hover:bg-plasma/20 transition-all cursor-pointer"
              >
                {t.createListing.prev}
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={loading}
                className="w-1/2 bg-gradient-to-r from-plasma to-nova text-white-force font-medium py-3 rounded-xl hover:shadow-lg hover:shadow-plasma/30 transition-all cursor-pointer"
              >
                {loading ? t.createListing.saving : id ? t.common.save : t.createListing.submit}
              </button>
            </div>
          </motion.div>
        )}
      </motion.div>

      {/* Verify.mn MO SMS Verification Modal in CreateListing */}
      {showVerifyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-card max-w-sm w-full p-6 rounded-2xl border border-plasma/40 bg-cosmic shadow-2xl relative"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-xl bg-plasma/20 text-plasma">
                  <Phone size={18} />
                </div>
                <h3 className="text-base font-bold text-starlight">Утасны дугаар баталгаажуулах</h3>
              </div>
              <button
                onClick={() => setShowVerifyModal(false)}
                className="text-nebula-text hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {isPhoneSuccess ? (
              <div className="py-6 text-center space-y-3">
                <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center mx-auto animate-bounce">
                  <CheckCircle2 size={32} />
                </div>
                <h4 className="text-lg font-bold text-emerald-400">Амжилттай баталгаажлаа!</h4>
                <p className="text-xs text-nebula-text">Зар оруулах 2-р алхам руу шилжиж байна...</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-3.5 bg-void/80 border border-white/10 rounded-xl text-center space-y-2">
                  <p className="text-xs text-nebula-text">
                    <strong className="text-plasma">{contactPhone}</strong> дугаараас доорх тусгай дугаарт код илгээнэ үү:
                  </p>
                  <div className="text-xl font-bold font-mono text-aurora">
                    Дугаар: <span className="text-white">144773</span>
                  </div>
                  <div className="text-2xl font-black font-mono tracking-widest text-plasma bg-plasma/10 py-2 rounded-lg border border-plasma/20">
                    {sessionData?.text || '...'}
                  </div>
                </div>

                {/* 1-Tap Mobile SMS Trigger Link */}
                {sessionData?.smsUri && (
                  <a
                    href={sessionData.smsUri}
                    className="w-full py-3 bg-gradient-to-r from-plasma to-nova text-white-force font-bold rounded-xl text-xs hover:shadow-lg hover:shadow-plasma/30 transition-all flex items-center justify-center space-x-2 text-center"
                  >
                    <Smartphone size={16} />
                    <span>📱 Мессеж илгээх (SMS нээх)</span>
                  </a>
                )}

                <div className="flex items-center justify-center space-x-2 py-2 text-xs text-amber-400 font-medium">
                  <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span>
                  <span>SMS хүлээж байна (3 секунд тутам шалгаж байна)...</span>
                </div>

                {verifyError && (
                  <div className="p-2.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-400 text-xs font-semibold text-center">
                    ⚠️ {verifyError}
                  </div>
                )}

                {/* Sandbox fallback action for dev */}
                {sessionData?.isSandbox && (
                  <div className="pt-2 border-t border-white/10">
                    <button
                      type="button"
                      onClick={handleSimulateVerifyInCreate}
                      className="w-full py-2 bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-white rounded-xl text-xs font-bold border border-emerald-500/30 transition-all"
                    >
                      🧪 [Тест горим] Шууд баталгаажуулах
                    </button>
                  </div>
                )}

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setShowVerifyModal(false)}
                    className="w-full py-2.5 bg-void/50 hover:bg-white/10 text-starlight text-xs font-semibold rounded-xl border border-white/10 transition-all"
                  >
                    Хаах
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}

      {/* ── In-Browser Photo Editor Modal ───────────────────────────────────── */}
      {editingImageIndex !== null && imagePreviews[editingImageIndex] && (
        <ImageEditorModal
          isOpen={editingImageIndex !== null}
          onClose={() => {
            const prevScroll = savedScrollPosRef.current;
            setEditingImageIndex(null);
            setTimeout(() => {
              window.scrollTo(0, prevScroll);
              document.documentElement.scrollTop = prevScroll;
            }, 10);
          }}
          imageSrc={imagePreviews[editingImageIndex]}
          onSave={handleSaveEditedImage}
        />
      )}
    </div>
  );
};

export default CreateListing;
