const jwt = require('jsonwebtoken');
const supabase = require('../config/supabase');

const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      const { data: user, error } = await supabase
        .from('users')
        .select('id, name, email, age, role, auth_provider, profile_image, profile_image_public_id, specialization_id, experience_years, phone, is_active, created_at, updated_at')
        .eq('id', decoded.id)
        .maybeSingle();

      if (error || !user || !user.is_active) {
        return res.status(401).json({ success: false, message: 'المستخدم غير نشط' });
      }

      // Map to match frontend expectations (camelCase, _id)
      req.user = {
        _id: user.id,
        name: user.name,
        email: user.email,
        age: user.age,
        role: user.role,
        authProvider: user.auth_provider,
        profileImage: user.profile_image,
        profileImagePublicId: user.profile_image_public_id,
        specialization: user.specialization_id,
        experienceYears: user.experience_years,
        phone: user.phone,
        isActive: user.is_active,
        createdAt: user.created_at,
        updatedAt: user.updated_at
      };

      next();
    } catch (error) {
      console.error('Auth Error:', error.message);
      return res.status(401).json({ success: false, message: 'ليس مصرحًا' });
    }
  }

  if (!token) {
    return res.status(401).json({ success: false, message: 'ليس مصرحًا، لا يوجد توكن' });
  }
};

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '7d',
  });
};

module.exports = { protect, generateToken };
