const supabase = require('../config/supabase');
const { cloudinary } = require('../config/cloudinary');

const getSpecializations = async (req, res) => {
  try {
    const { data: specializations, error } = await supabase
      .from('specializations')
      .select('*')
      .eq('is_active', true)
      .order('name', { ascending: true });

    if (error) throw error;

    const data = await Promise.all((specializations || []).map(async (s) => {
      const spec = {
        _id: s.id,
        name: s.name,
        description: s.description,
        image: s.image,
        imagePublicId: s.image_public_id,
        createdBy: s.created_by,
        isActive: s.is_active,
        createdAt: s.created_at,
        updatedAt: s.updated_at
      };

      const { data: creator } = await supabase
        .from('users').select('id, name')
        .eq('id', s.created_by).maybeSingle();
      if (creator) spec.createdBy = { _id: creator.id, name: creator.name };

      return spec;
    }));

    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const uploadSpecializationImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'لم يتم اختيار صورة' });
    }

    const { data: specialization, error: fetchError } = await supabase
      .from('specializations')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (fetchError) throw fetchError;

    if (!specialization) {
      await cloudinary.uploader.destroy(req.file.filename);
      return res.status(404).json({ success: false, message: 'التخصص غير موجود' });
    }

    if (specialization.image_public_id) {
      try {
        await cloudinary.uploader.destroy(specialization.image_public_id);
      } catch (error) {
        console.log('Error deleting old image from Cloudinary:', error);
      }
    }

    const { data, error } = await supabase
      .from('specializations')
      .update({
        image: req.file.path,
        image_public_id: req.file.filename
      })
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;

    res.json({
      success: true,
      message: 'تم رفع صورة التخصص بنجاح',
      image: data.image
    });
  } catch (error) {
    if (req.file) {
      try { await cloudinary.uploader.destroy(req.file.filename); } catch (_) {}
    }
    res.status(400).json({ success: false, message: error.message });
  }
};

const deleteSpecializationImage = async (req, res) => {
  try {
    const { data: specialization, error: fetchError } = await supabase
      .from('specializations')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (fetchError) throw fetchError;

    if (!specialization || !specialization.image_public_id) {
      return res.status(400).json({ success: false, message: 'لا توجد صورة لحذفها' });
    }

    try {
      await cloudinary.uploader.destroy(specialization.image_public_id);
    } catch (error) {
      console.log('Error deleting image from Cloudinary:', error);
    }

    const { error } = await supabase
      .from('specializations')
      .update({ image: null, image_public_id: null })
      .eq('id', req.params.id);

    if (error) throw error;

    res.json({ success: true, message: 'تم حذف صورة التخصص بنجاح' });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const updateSpecialization = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('specializations')
      .update(req.body)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;

    if (!data) {
      return res.status(404).json({ success: false, message: 'التخصص غير موجود' });
    }

    res.json({
      success: true,
      data: {
        _id: data.id, name: data.name, description: data.description,
        image: data.image, imagePublicId: data.image_public_id,
        createdBy: data.created_by, isActive: data.is_active,
        createdAt: data.created_at, updatedAt: data.updated_at
      }
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const deleteSpecialization = async (req, res) => {
  try {
    const { data: specialization, error: fetchError } = await supabase
      .from('specializations')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (fetchError) throw fetchError;
    if (!specialization) {
      return res.status(404).json({ success: false, message: 'التخصص غير موجود' });
    }

    if (specialization.image_public_id) {
      try {
        await cloudinary.uploader.destroy(specialization.image_public_id);
      } catch (error) {
        console.log('Error deleting image from Cloudinary:', error);
      }
    }

    const { error } = await supabase
      .from('specializations')
      .update({ is_active: false })
      .eq('id', req.params.id);

    if (error) throw error;

    res.json({ success: true, message: 'تم حذف التخصص بنجاح' });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

module.exports = {
  getSpecializations, updateSpecialization, deleteSpecialization,
  uploadSpecializationImage, deleteSpecializationImage
};
