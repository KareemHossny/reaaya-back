const supabase = require('../config/supabase');
const { cloudinary } = require('../config/cloudinary');

const uploadProfileImage = async (req, res) => {
  try {
    console.log('Upload request received - File:', req.file);
    console.log('Upload request received - User:', req.user._id);

    if (!req.file) {
      return res.status(400).json({ success: false, message: 'لم يتم اختيار صورة' });
    }

    if (req.user.role !== 'doctor') {
      if (req.file && req.file.filename) {
        try { await cloudinary.uploader.destroy(req.file.filename); } catch (_) {}
      }
      return res.status(403).json({ success: false, message: 'مسموح للأطباء فقط برفع الصور' });
    }

    const { data: doctor, error: fetchError } = await supabase
      .from('users')
      .select('*')
      .eq('id', req.user._id)
      .maybeSingle();

    if (fetchError) throw fetchError;
    if (!doctor) {
      if (req.file && req.file.filename) {
        try { await cloudinary.uploader.destroy(req.file.filename); } catch (_) {}
      }
      return res.status(404).json({ success: false, message: 'الطبيب غير موجود' });
    }

    if (doctor.profile_image_public_id) {
      try {
        await cloudinary.uploader.destroy(doctor.profile_image_public_id);
        console.log('Old image deleted:', doctor.profile_image_public_id);
      } catch (error) {
        console.log('Error deleting old image:', error);
      }
    }

    const { error } = await supabase
      .from('users')
      .update({
        profile_image: req.file.path,
        profile_image_public_id: req.file.filename
      })
      .eq('id', req.user._id);

    if (error) throw error;

    console.log('Image uploaded successfully - URL:', req.file.path);

    res.json({
      success: true,
      message: 'تم رفع الصورة بنجاح',
      profileImage: req.file.path
    });
  } catch (error) {
    console.error('Upload error:', error);

    if (req.file && req.file.filename) {
      try { await cloudinary.uploader.destroy(req.file.filename); } catch (_) {}
    }

    res.status(400).json({ success: false, message: error.message || 'فشل في رفع الصورة' });
  }
};

const deleteProfileImage = async (req, res) => {
  try {
    const { data: doctor, error: fetchError } = await supabase
      .from('users')
      .select('*')
      .eq('id', req.user._id)
      .maybeSingle();

    if (fetchError) throw fetchError;

    if (!doctor || !doctor.profile_image || !doctor.profile_image_public_id) {
      return res.status(400).json({ success: false, message: 'لا توجد صورة لحذفها' });
    }

    console.log('Deleting image - Public ID:', doctor.profile_image_public_id);

    try {
      const result = await cloudinary.uploader.destroy(doctor.profile_image_public_id);
      console.log('Cloudinary delete result:', result);
    } catch (error) {
      console.log('Error deleting image from Cloudinary:', error);
    }

    const { error } = await supabase
      .from('users')
      .update({ profile_image: null, profile_image_public_id: null })
      .eq('id', req.user._id);

    if (error) throw error;

    res.json({ success: true, message: 'تم حذف الصورة بنجاح' });
  } catch (error) {
    console.error('Delete error:', error);
    res.status(400).json({ success: false, message: error.message || 'فشل في حذف الصورة' });
  }
};

const getProfileImage = async (req, res) => {
  try {
    const { userId } = req.params;

    const { data: user, error } = await supabase
      .from('users')
      .select('id, profile_image, role, name')
      .eq('id', userId)
      .maybeSingle();

    if (error) throw error;

    if (!user || user.role !== 'doctor' || !user.profile_image) {
      return res.status(404).json({ success: false, message: 'الصورة غير موجودة' });
    }

    res.json({ success: true, profileImage: user.profile_image });
  } catch (error) {
    console.error('Get image error:', error);
    res.status(400).json({ success: false, message: error.message || 'فشل في جلب الصورة' });
  }
};

module.exports = { uploadProfileImage, deleteProfileImage, getProfileImage };
