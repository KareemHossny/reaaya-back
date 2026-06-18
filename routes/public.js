const express = require('express');
const supabase = require('../config/supabase');

const router = express.Router();

const getPublicDoctors = async (req, res) => {
  try {
    const { data: doctors, error } = await supabase
      .from('users')
      .select('id, name, email, phone, specialization_id, profile_image, experience_years')
      .eq('role', 'doctor')
      .eq('is_active', true)
      .order('name', { ascending: true });

    if (error) throw error;

    const result = await Promise.all((doctors || []).map(async (doc) => {
      const d = {
        _id: doc.id,
        name: doc.name,
        email: doc.email,
        phone: doc.phone,
        specialization: doc.specialization_id,
        profileImage: doc.profile_image,
        experienceYears: doc.experience_years
      };

      if (d.specialization) {
        const { data: spec } = await supabase
          .from('specializations').select('id, name, description')
          .eq('id', d.specialization).maybeSingle();
        if (spec) d.specialization = { _id: spec.id, name: spec.name, description: spec.description };
      }

      return d;
    }));

    res.json(result);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

const getPublicSpecializations = async (req, res) => {
  try {
    const { data: specializations, error } = await supabase
      .from('specializations')
      .select('id, name, description, image')
      .eq('is_active', true)
      .order('name', { ascending: true });

    if (error) throw error;

    const result = (specializations || []).map(s => ({
      _id: s.id,
      name: s.name,
      description: s.description,
      image: s.image
    }));

    res.json(result);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

const getPublicStats = async (req, res) => {
  try {
    const { count: totalDoctors } = await supabase
      .from('users')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'doctor')
      .eq('is_active', true);

    const { count: totalSpecializations } = await supabase
      .from('specializations')
      .select('id', { count: 'exact', head: true })
      .eq('is_active', true);

    const { count: totalAppointments } = await supabase
      .from('appointments')
      .select('id', { count: 'exact', head: true });

    const { count: totalPatients } = await supabase
      .from('users')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'patient')
      .eq('is_active', true);

    res.json({
      totalDoctors: totalDoctors || 0,
      totalSpecializations: totalSpecializations || 0,
      totalAppointments: totalAppointments || 0,
      totalPatients: totalPatients || 0
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

const getPublicDoctorDetails = async (req, res) => {
  try {
    const { id } = req.params;

    const { data: doctor, error } = await supabase
      .from('users')
      .select('id, name, email, phone, specialization_id, profile_image, experience_years')
      .eq('id', id)
      .eq('role', 'doctor')
      .eq('is_active', true)
      .maybeSingle();

    if (error) throw error;
    if (!doctor) {
      return res.status(404).json({ message: 'الطبيب غير موجود' });
    }

    const d = {
      _id: doctor.id,
      name: doctor.name,
      email: doctor.email,
      phone: doctor.phone,
      specialization: doctor.specialization_id,
      profileImage: doctor.profile_image,
      experienceYears: doctor.experience_years
    };

    if (d.specialization) {
      const { data: spec } = await supabase
        .from('specializations').select('id, name, description')
        .eq('id', d.specialization).maybeSingle();
      if (spec) d.specialization = { _id: spec.id, name: spec.name, description: spec.description };
    }

    res.json(d);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

router.get('/doctors', getPublicDoctors);
router.get('/doctors/:id', getPublicDoctorDetails);
router.get('/specializations', getPublicSpecializations);
router.get('/stats', getPublicStats);

module.exports = router;
